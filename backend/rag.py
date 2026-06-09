import os
import json
import asyncio
import fitz  # PyMuPDF
import faiss
import numpy as np
from sentence_transformers import SentenceTransformer
from langchain_text_splitters import RecursiveCharacterTextSplitter
from google import genai
from google.genai import types

from session import sessions

# Load embedding model once at startup (CPU, no API key needed)
print("Loading sentence-transformer model...")
embedder = SentenceTransformer("all-MiniLM-L6-v2")
print("Model loaded.")

# Gemini client (new google-genai SDK)
client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

SYSTEM_PROMPT = (
    "You are a helpful assistant that answers questions based ONLY on the provided "
    "document context. Always cite your sources as [filename: page N] inline. "
    "If the answer is not in the context, say so clearly."
)

splitter = RecursiveCharacterTextSplitter(chunk_size=800, chunk_overlap=100)


def extract_text_from_pdf(pdf_bytes: bytes, filename: str) -> list[dict]:
    """Extract text page-by-page from a PDF."""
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
    """
    Process uploaded PDFs:
    - Extract text
    - Chunk with LangChain
    - Embed with sentence-transformers
    - Store in FAISS index
    Returns file metadata.
    """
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

    # Embed all chunks
    texts = [c["text"] for c in all_chunks]
    embeddings = embedder.encode(texts, show_progress_bar=False, convert_to_numpy=True)
    embeddings = embeddings.astype(np.float32)

    # Build FAISS index
    dim = embeddings.shape[1]
    index = faiss.IndexFlatL2(dim)
    index.add(embeddings)

    sessions[session_id] = {
        "index": index,
        "chunks": all_chunks,
        "embeddings": embeddings,
    }

    return file_results


def retrieve_chunks(session_id: str, question: str, k: int = 5) -> list[dict]:
    """Embed question and retrieve top-k chunks from FAISS."""
    session = sessions[session_id]
    index = session["index"]
    chunks = session["chunks"]

    q_embedding = embedder.encode([question], convert_to_numpy=True).astype(np.float32)
    distances, indices = index.search(q_embedding, k)

    results = []
    for idx in indices[0]:
        if idx < len(chunks):
            results.append(chunks[idx])
    return results


def build_gemini_prompt(question: str, context_chunks: list[dict], history: list[dict]) -> tuple[str, list]:
    """Build the prompt and conversation history for Gemini."""
    context_parts = []
    for chunk in context_chunks:
        context_parts.append(
            f"[{chunk['filename']}: page {chunk['page']}]\n{chunk['text']}"
        )
    context = "\n\n---\n\n".join(context_parts)

    # Build history for Gemini (list of Content objects)
    gemini_history = []
    for turn in history[-6:]:
        role = "user" if turn["role"] == "user" else "model"
        gemini_history.append(
            types.Content(role=role, parts=[types.Part(text=turn["content"])])
        )

    # Final user message includes context
    user_message = f"Context:\n{context}\n\nQuestion: {question}"

    return user_message, gemini_history


async def query_rag(session_id: str, question: str, history: list[dict]):
    """
    Retrieve context, call Gemini with streaming, yield SSE events.
    First event contains sources metadata.
    """
    chunks = retrieve_chunks(session_id, question)

    sources = [
        {
            "doc": c["filename"],
            "page": c["page"],
            "snippet": c["text"][:200],
        }
        for c in chunks
    ]

    # Emit sources as first SSE event
    yield f"data: {json.dumps({'type': 'sources', 'sources': sources})}\n\n"

    user_message, gemini_history = build_gemini_prompt(question, chunks, history)

    try:
        # Use streaming with the new google-genai SDK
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
    """Remove a session from memory."""
    sessions.pop(session_id, None)
