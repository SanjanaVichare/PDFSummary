import os
import uuid
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import List, Optional
from dotenv import load_dotenv

load_dotenv()

from rag import process_pdfs, query_rag, clear_session
from session import sessions
from usage import increment_questions, increment_uploads, check_limit, get_usage

app = FastAPI(title="PDF Q&A API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class QueryRequest(BaseModel):
    session_id: str
    question: str
    history: Optional[List[dict]] = []


class ResetRequest(BaseModel):
    session_id: str


@app.post("/upload")
async def upload_pdfs(files: List[UploadFile] = File(...)):
    # Check upload limit
    over, msg = check_limit("uploads")
    if over:
        raise HTTPException(status_code=429, detail=msg)

    session_id = str(uuid.uuid4())
    file_results = []
    pdf_data = []

    for file in files:
        if not file.filename.endswith(".pdf"):
            raise HTTPException(status_code=400, detail=f"{file.filename} is not a PDF")
        content = await file.read()
        pdf_data.append({"name": file.filename, "content": content})

    try:
        file_results = process_pdfs(session_id, pdf_data)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    # Count upload
    increment_uploads()

    return {"session_id": session_id, "files": file_results}


@app.post("/query")
async def query(req: QueryRequest):
    if req.session_id not in sessions:
        raise HTTPException(status_code=404, detail="Session not found. Please upload a PDF first.")

    # Check question limit
    over, msg = check_limit("questions")
    if over:
        raise HTTPException(status_code=429, detail=msg)

    # Count question
    increment_questions()

    async def event_stream():
        async for chunk in query_rag(req.session_id, req.question, req.history or []):
            yield chunk

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@app.delete("/reset")
async def reset(req: ResetRequest):
    clear_session(req.session_id)
    return {"message": "Session cleared"}


@app.get("/usage")
async def usage():
    return get_usage()


@app.get("/health")
async def health():
    return {"status": "ok"}