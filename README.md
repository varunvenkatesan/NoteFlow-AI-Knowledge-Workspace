
# 🧠 NotebookLM Clone

A lightweight web-based application that allows users to upload and interact with PDF documents through a chat interface powered by a local TinyLLaMA model via Ollama. Built using **React** (Frontend), **FastAPI** (Backend), and **Ollama** (LLM runtime).

---

## 🚀 Project Setup

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/noteflow.git
cd noteflow
```

---

### 2. Frontend Setup

```bash
cd frontend
npm install
npm start
```

> **Note:** Use `npm start`, not `npm run dev`. This project uses Create React App.

---

### 3. Backend Setup

```bash
cd ../backend
python -m venv venv
# For Windows:
venv\Scripts\activate
# For macOS/Linux:
source venv/bin/activate

pip install -r requirements.txt
```

---

### 4. Choose Your LLM

#### Option A: Google Gemini API (Recommended) ⭐
**Fastest & Easiest Setup**

1. Get free API key: https://makersuite.google.com/app/apikey
2. Edit `backend/.env`:
   ```
   GEMINI_API_KEY=your_key_here
   ```
3. Start backend:
   ```
   uvicorn main:app --reload --port 8000
   ```

**Pros:** Fast responses, no installation, free tier, better quality

---

#### Option B: Local Ollama
**Privacy-First, Self-Hosted**

1. Download: https://ollama.com
2. Install Ollama and run:
   ```bash
   ollama pull tinyllama
   ollama run tinyllama
   ```
3. Backend will auto-connect (no .env needed)

**Pros:** Works offline, completely private, free

---

> **Recommended:** Use Gemini API for fastest & easiest setup! See [GEMINI_SETUP.md](./GEMINI_SETUP.md) for detailed instructions.

---

## � Quick Setup (Development)

For a complete step-by-step guide with troubleshooting, see [SETUP_GUIDE.md](./SETUP_GUIDE.md)

**Verify your setup:**
```bash
python quickcheck.py
```

---

## �🌐 Deployment on Render

- **Frontend**: Deploy the static build from `frontend/dist`
- **Backend**: Deploy FastAPI server from the `backend` folder
- **TinyLLaMA**: Must run locally or on a GPU-enabled cloud instance (Render does not support GPU inference)

---

## 📁 Folder Structure

```
noteflow/
├── backend/
│   └── main.py
├── frontend/
│   ├── src/
│   └── public/
├── README.md
```

---

## ✅ Features

- Upload and view PDF documents
- Chat with PDFs using TinyLLaMA
- Clean UI without download/print distractions
- Works entirely locally

---

## ⚠️ Notes

- Ollama **must be running** for the chatbot to work.
- LLM is currently supported **only for local inference**.

---

## 🐙 Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit with frontend, backend, and README"
git branch -M main
git remote add origin https://github.com/your-username/noteflow.git
git push -u origin main
```
