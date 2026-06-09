import os
import json
import asyncio
import fitz
import faiss
import numpy as np
from langchain_text_splitters import RecursiveCharacterTextSplitter
from google import genai
from google.genai import types

from session import sessions

client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

SYSTEM_PROMPT = (
    "You are a helpful assistant that answers questions based ONLY on the provided "
    "document context. Always cite your sources as [filename: page N] inline. "
    "If the answer is not in the context, say so clearly."
)

splitter = RecursiveCharacterTextSplitter(chunk_size=800, chunk_overlap=100)


def embed_texts(texts: list[str]) -> np.ndarray:
    """Embed texts using Gemini embedding model."""
    result = client.models.embed_content(
        model="gemini-embedding-001",
        contents=texts,
    )
    embeddings = [e.values for e in result.embeddings]
    return np.array(embeddings, dtype=np.float32)


def extract_text_from_pdf(pdf_bytes: bytes, filename: str) -> list[dict]:
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    pages = []
    for page_num in range(len(doc)):
        page = doc[page_num]
        text = page.get_text("text").strip()
        if text:
            pages.append({"filename": filename, "page": page_num + 1, "text": text})
    doc.close()
    return pages


def process_pdfs(session_id: str, pdf_data: list[dict]) -> list[dict]:
    all_chunks = []
    file_results = []

    for pdf in pdf_data:
        filename = pdf["name"]
        content = pdf["content"]
        try:
            pages = extract_text_from_pdf(content, filename)
            page_count = len(pages)
            file_chunks = []
            for page_info in pages:
                texts = splitter.split_text(page_info["text"])
                for t in texts:
                    file_chunks.append({
                        "text": t,
                        "filename": filename,
                        "page": page_info["page"],
                    })
            all_chunks.extend(file_chunks)
            file_results.append({
                "name": filename,
                "pages": page_count,
                "chunks": len(file_chunks),
                "status": "ready",
            })
        except Exception as e:
            file_results.append({
                "name": filename,
                "pages": 0,
                "chunks": 0,
                "status": "error",
                "error": str(e),
            })

    if not all_chunks:
        raise ValueError("No text could be extracted from the uploaded PDFs.")

    texts = [c["text"] for c in all_chunks]
    embeddings = embed_texts(texts)

    dim = embeddings.shape[1]
    index = faiss.IndexFlatL2(dim)
    index.add(embeddings)

    sessions[session_id] = {
        "index": index,
        "chunks": all_chunks,
    }

    return file_results


def retrieve_chunks(session_id: str, question: str, k: int = 5) -> list[dict]:
    session = sessions[session_id]
    index = session["index"]
    chunks = session["chunks"]

    q_embedding = embed_texts([question])
    distances, indices = index.search(q_embedding, k)

    results = []
    for idx in indices[0]:
        if idx < len(chunks):
            results.append(chunks[idx])
    return results


def build_gemini_prompt(question: str, context_chunks: list[dict], history: list[dict]) -> tuple[str, list]:
    context_parts = []
    for chunk in context_chunks:
        context_parts.append(f"[{chunk['filename']}: page {chunk['page']}]\n{chunk['text']}")
    context = "\n\n---\n\n".join(context_parts)

    gemini_history = []
    for turn in history[-6:]:
        role = "user" if turn["role"] == "user" else "model"
        gemini_history.append(
            types.Content(role=role, parts=[types.Part(text=turn["content"])])
        )

    user_message = f"Context:\n{context}\n\nQuestion: {question}"
    return user_message, gemini_history


async def query_rag(session_id: str, question: str, history: list[dict]):
    chunks = retrieve_chunks(session_id, question)

    sources = [
        {"doc": c["filename"], "page": c["page"], "snippet": c["text"][:200]}
        for c in chunks
    ]

    yield f"data: {json.dumps({'type': 'sources', 'sources': sources})}\n\n"

    user_message, gemini_history = build_gemini_prompt(question, chunks, history)

    try:
        response = client.models.generate_content_stream(
            model="gemini-2.5-flash-lite",
            contents=gemini_history + [
                types.Content(role="user", parts=[types.Part(text=user_message)])
            ],
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                temperature=0.2,
                max_output_tokens=1024,
            ),
        )

        for chunk in response:
            if chunk.text:
                yield f"data: {json.dumps({'type': 'token', 'text': chunk.text})}\n\n"
                await asyncio.sleep(0)

        yield f"data: {json.dumps({'type': 'done'})}\n\n"

    except Exception as e:
        yield f"data: {json.dumps({'type': 'error', 'message': str(e)})}\n\n"


def clear_session(session_id: str):
    sessions.pop(session_id, None)