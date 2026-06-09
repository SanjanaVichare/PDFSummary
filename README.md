# PDF Q&A — Ask Your Documents

A full-stack RAG (Retrieval-Augmented Generation) app that lets you upload PDFs and ask questions about them. Built entirely with free, open-source tools.

## Tech Stack

| Layer | Tool | Cost |
|---|---|---|
| Frontend | React 18 + Vite + Tailwind CSS | Free |
| Backend | FastAPI (Python 3.11) | Free |
| PDF Parsing | PyMuPDF (fitz) | Free / OSS |
| Chunking | LangChain RecursiveCharacterTextSplitter | Free / OSS |
| Embeddings | sentence-transformers (all-MiniLM-L6-v2) — runs locally on CPU | Free / OSS |
| Vector Store | FAISS (faiss-cpu) — in-memory per session | Free / OSS |
| LLM | Groq free tier — llama-3.1-8b-instant | **Free** (no CC needed) |
| Deployment | Docker Compose | Free |

## Quick Start

### 1. Get a free Groq API key
Go to [console.groq.com](https://console.groq.com) and sign up — no credit card required.

### 2. Set up your environment
```bash
cp .env.example .env
# Edit .env and paste your GROQ_API_KEY
```

### 3. Launch with Docker Compose
```bash
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- API docs: http://localhost:8000/docs

> **Note:** The first build downloads the `all-MiniLM-L6-v2` embedding model (~90 MB). Subsequent builds use the Docker cache.

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/upload` | Upload PDFs (multipart/form-data) |
| `POST` | `/query` | Ask a question (SSE streaming response) |
| `DELETE` | `/reset` | Clear a session from memory |
| `GET` | `/health` | Health check |

## Architecture

```
Browser ──► React UI
              │
              ▼
         FastAPI backend
              │
    ┌─────────┴──────────┐
    │                    │
 PyMuPDF             Groq API
 LangChain splitter  (llama-3.1-8b-instant)
 sentence-transformers
 FAISS (in-memory)
```

## Features

- **Drag-and-drop PDF upload** with real-time status pills (Indexing / Ready / Error)
- **Streaming responses** — tokens arrive as they're generated
- **Source citations** — every AI answer shows which document and page it came from, with a 2-line snippet
- **Conversation history** — the LLM sees the last 6 turns of context
- **Collapsible sidebar** — more screen space on smaller displays
- **Session-based** — each upload creates an isolated FAISS index in memory
