# NoteFlow AI Knowledge Workspace

NoteFlow AI Knowledge Workspace is an AI-powered document intelligence platform for collecting knowledge from PDFs and web pages, generating structured notes, and chatting with uploaded content through semantic retrieval.

## Overview

This project helps users turn scattered study, research, and reference material into an organized AI workspace. Users can upload PDF documents, fetch content from web URLs, generate notes, and ask contextual questions based on their saved sources.

## Screenshots

<p align="center">
  <img src="https://github.com/user-attachments/assets/7119cb04-b228-48b8-bb3c-40bb9a2b491c" alt="NoteFlow AI landing page" width="900" />
</p>

<p align="center">
  <img src="https://github.com/user-attachments/assets/dbe84749-4e10-44b2-b6f2-03e054ad1ce1" alt="NoteFlow AI workspace dashboard" width="900" />
</p>


## Key Features

- PDF upload and document processing
- Web content fetching from URLs
- AI-powered note generation
- Context-aware chat with uploaded knowledge
- Semantic search and retrieval workflow
- Supabase-backed authentication and data storage
- React frontend with a FastAPI backend
- Gemini API support for AI responses

## Tech Stack

- Frontend: React, Tailwind CSS
- Backend: FastAPI, Python
- Database/Auth: Supabase
- AI: Google Gemini API
- Document Processing: PDF and web content extraction

## Project Structure

```text
noteflow/
+-- backend/
|   +-- main.py
|   +-- requirements.txt
|   +-- .env.example
+-- frontend/
|   +-- src/
|   +-- public/
|   +-- package.json
+-- supabase_migration.sql
+-- supabase_migration_v2.sql
+-- README.md
```

## Environment Variables

Create a local environment file from the example:

```bash
cd backend
cp .env.example .env
```

Then add your own values:

```env
GEMINI_API_KEY=your_gemini_api_key_here
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_supabase_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key_here
SUPABASE_DOCUMENTS_BUCKET=documents
```

The real `.env` file is ignored by Git and should not be committed.

## Backend Setup

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

For macOS/Linux activation:

```bash
source venv/bin/activate
```

## Frontend Setup

```bash
cd frontend
npm install
npm start
```

The frontend runs with Create React App.

## Database Setup

Run the Supabase migration files in your Supabase SQL editor:

```text
supabase_migration.sql
supabase_migration_v2.sql
```

These migrations create the tables and fields required for documents, notes, profiles, and workspace history.

## Usage

1. Start the backend server.
2. Start the frontend app.
3. Sign in or create an account.
4. Upload a PDF or fetch content from a web URL.
5. Generate notes and ask questions based on your saved sources.


## Repository

GitHub: https://github.com/varunvenkatesan/NoteFlow-AI-Knowledge-Workspace
