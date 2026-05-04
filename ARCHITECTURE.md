# 📐 Architecture & Technical Overview

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     USER BROWSER                            │
│               (http://localhost:3000)                       │
│  ┌──────────────────────────────────────────────────────┐  │
│  │              React Frontend (React 19)               │  │
│  │  - App.js (Main component)                           │  │
│  │  - ChatBox.jsx (Chat interface)                      │  │
│  │  - PDFViewer.jsx (PDF display)                       │  │
│  └──────────────────────────────────────────────────────┘  │
└──────────────────────────┬─────────────────────────────────┘
                           │
                    HTTP / REST API
                           │
        ┌──────────────────┴──────────────────┐
        │                                     │
┌───────▼─────────────────────────┐  ┌──────▼─────────────┐
│   FastAPI Backend               │  │   Ollama LLM      │
│  (http://localhost:8000)        │  │  localhost:11434  │
│  ┌─────────────────────────────┐│  │  ┌──────────────┐ │
│  │ /upload-pdf/                ││  │  │ TinyLLaMA    │ │
│  │  - Accept PDF file          ││  │  │ (LLM Model)  │ │
│  │  - Extract text with PyMuPDF││  │  └──────────────┘ │
│  │  - Return extracted text    ││  │                    │
│  └─────────────────────────────┘│  └────────────────────┘
│  ┌─────────────────────────────┐│
│  │ /chat/                       ││
│  │  - Accept question + context││
│  │  - Send to Ollama for LLM   ││
│  │  - Return AI response       ││
│  └─────────────────────────────┘│
└────────────────────────────────────┘
```

## Data Flow

### 1. PDF Upload Flow
```
User selects PDF
        ↓
Frontend creates FormData
        ↓
POST /upload-pdf/ ← Backend receives file
        ↓
PyMuPDF extracts text
        ↓
Returns extracted text to Frontend
        ↓
Frontend stores in memory (pdfText)
```

### 2. Chat Flow
```
User asks question
        ↓
Frontend sends: {question, context}
        ↓
POST /chat/ ← Backend receives request
        ↓
Backend creates prompt with context
        ↓
Requests Ollama (TinyLLaMA) via HTTP
        ↓
Ollama generates response
        ↓
Backend returns response
        ↓
Frontend displays in chat UI
```

## Technologies Used

### Frontend
- **React 19.1.1** - UI framework
- **Axios** - HTTP client for API requests
- **Lucide React** - Icon library
- **Tailwind CSS** - Utility-first CSS framework
- **react-pdf** - PDF viewer component

### Backend
- **FastAPI 0.116.1** - Modern Python web framework
- **Uvicorn 0.35.0** - ASGI server
- **PyMuPDF (fitz)** - PDF text extraction
- **Pydantic** - Data validation
- **Requests** - HTTP client for Ollama communication

### LLM Runtime
- **Ollama** - Local LLM runtime
- **TinyLLaMA** - Lightweight language model (~2GB)

## API Endpoints

### POST /upload-pdf/
**Purpose:** Extract text from uploaded PDF

**Request:**
```
Content-Type: multipart/form-data
{
  "file": <PDF file>
}
```

**Response:**
```json
{
  "text": "Extracted text from PDF..."
}
```

**Error Response:**
```json
{
  "detail": "Only PDF files are allowed."
}
```

---

### POST /chat/
**Purpose:** Get AI response to user question based on PDF context

**Request:**
```json
{
  "question": "What is the main topic?",
  "context": "This document discusses..."
}
```

**Response:**
```json
{
  "response": "The main topic is... [AI generated response]"
}
```

**Error Response:**
```json
{
  "detail": "LLM request failed: [error details]"
}
```

---

## Environment Setup

### Development (localhost)
- Frontend: `http://localhost:3000`
- Backend: `http://localhost:8000`
- Ollama: `http://localhost:11434`

### Production (Render)
- Frontend: Deployed as static build
- Backend: Deployed as Render Web Service
- Ollama: Must run separately (not supported by Render GPU)

---

## Component Details

### Frontend Components

#### App.js
- Main container component
- Handles PDF upload logic
- Manages state: pdfText, pdfURL, uploadProgress
- Communicates with `/upload-pdf/` endpoint
- Stores PDF URL in localStorage for persistence

**Key Functions:**
- `handleUpload()` - Handles PDF file selection and upload
- `resetUpload()` - Clears uploaded PDF and chat
- `triggerFileUpload()` - Opens file picker

#### ChatBox.jsx
- Chat interface component
- Displays conversation history
- Handles user questions
- Communicates with `/chat/` endpoint
- Shows loading states and error messages

**Key Functions:**
- `handleAsk()` - Sends question to backend
- Displays suggested questions until first interaction
- Shows user/bot message types with different styling

#### PDFViewer.jsx
- PDF rendering component
- Uses react-pdf library
- Displays pages side-by-side or single page
- Full navigation controls

---

### Backend Components

#### main.py
- FastAPI application setup
- CORS middleware configuration
- PDF upload and text extraction endpoint
- LLM chat endpoint
- Ollama integration

---

## CORS Configuration

Currently configured to accept requests from any origin:
```python
allow_origins=["*"]
```

**⚠️ Security Note:** For production, change this to specific domains:
```python
allow_origins=["https://yourdomain.com"]
```

---

## Error Handling

### Frontend Errors
- Network errors → "Error uploading PDF"
- Invalid PDF files → Best effort parsing or error notification
- LLM errors → "❌ Failed to get answer." with error details

### Backend Errors
- Non-PDF file upload → 400 Bad Request
- PDF parsing failure → 500 Internal Server Error
- LLM connection failure → 500 Internal Server Error
- Invalid chat request → 422 Unprocessable Entity

---

## Performance Considerations

1. **PDF Size:** Larger PDFs take longer to extract and process
2. **LLM Response:** TinyLLaMA responses may take 5-30 seconds depending on hardware
3. **Memory:** Frontend stores PDFs in memory; consider splitting for very large PDFs
4. **Concurrency:** FastAPI can handle multiple concurrent requests

---

## Security Notes

1. **No Authentication:** Currently open to all users
2. **File Upload:** Validates file type (PDF only)
3. **CORS:** Allows all origins (configure for production)
4. **Sensitive Data:** PDFs stored only in browser memory (cleared on refresh)

---

## Troubleshooting Guide

### Error: "Cannot connect to Ollama"
- Ensure Ollama is running: `ollama run tinyllama`
- Check port: Should be 11434

### Error: "404 Not Found" from chat endpoint
- Verify FastAPI server is running on port 8000
- Check backend terminal for any error messages

### Error: PDF upload fails silently
- Check file size (very large files may timeout)
- Verify file is valid PDF
- Check browser console for detailed errors

### Error: Chat responses are empty
- Ensure TinyLLaMA model is loaded in Ollama
- Check backend logs for LLM errors
- Try a simpler question

---

## Next Steps for Customization

1. **Change LLM Model:** Replace "tinyllama" with another Ollama model
2. **Add Authentication:** Use JWT tokens or OAuth
3. **Add Database:** Store conversation history
4. **Improve UI:** Add dark mode, better styling
5. **Add Features:** File uploads, voice input, export conversations
