"""
NoteFlow AI — Complete Backend API
FastAPI server with Supabase Storage, Gemini AI, and full CRUD endpoints.
"""

from fastapi import FastAPI, UploadFile, File, HTTPException, Header, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
import fitz  # PyMuPDF
import os
import uuid
import re
import json
import traceback
from datetime import datetime
import logging
from io import BytesIO
from urllib.parse import urlparse, quote_plus
from collections import Counter

import google.generativeai as genai
from dotenv import load_dotenv
import requests
from bs4 import BeautifulSoup
from supabase import create_client, Client
from pypdf import PdfReader

try:
    from readability import Document as ReadabilityDocument
except Exception:
    ReadabilityDocument = None

load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("noteflow-api")

# ══════════════════════════════════════════════
# Configuration
# ══════════════════════════════════════════════

app = FastAPI(title="NoteFlow AI API", version="2.0.0")

# Gemini AI
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
GEMINI_MODEL_CANDIDATES = [
    GEMINI_MODEL,
    "gemini-2.5-flash",
    "gemini-1.5-flash",
]
if GEMINI_API_KEY:
    genai.configure(api_key=GEMINI_API_KEY)
    MODEL = genai.GenerativeModel(GEMINI_MODEL)
else:
    logger.warning("[Config] GEMINI_API_KEY not found. AI features will return fallback responses.")
    MODEL = None

# YouTube suggestion mode (no external API calls)
YOUTUBE_SEARCH_MODE = "keyword-url"
logger.info("[Config] YouTube suggestion mode: %s", YOUTUBE_SEARCH_MODE)

# Supabase
SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY", "")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
SUPABASE_BUCKET = os.getenv("SUPABASE_DOCUMENTS_BUCKET", "documents")
SUPABASE_KEY = SUPABASE_SERVICE_KEY or SUPABASE_ANON_KEY

logger.info("[Config] SUPABASE_URL loaded: %s", bool(SUPABASE_URL))
logger.info("[Config] SUPABASE_ANON_KEY loaded: %s", bool(SUPABASE_ANON_KEY))
logger.info("[Config] SUPABASE_SERVICE_ROLE_KEY loaded: %s", bool(SUPABASE_SERVICE_KEY))

supabase_client: Optional[Client] = None
if SUPABASE_URL and SUPABASE_KEY:
    supabase_client = create_client(SUPABASE_URL, SUPABASE_KEY)
    logger.info("[Supabase] Connected to %s", SUPABASE_URL)
else:
    logger.warning("[Supabase] Missing SUPABASE_URL or keys. Using in-memory/local fallback storage.")

# In-memory fallback storage (when Supabase is not configured)
memory_documents = {}  # section_id -> [documents]
memory_messages = {}   # section_id -> [messages]

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Local upload directory (fallback when no Supabase storage)
UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

# Local state directory keeps session data available even when Supabase schema
# is incomplete or unavailable in the current environment.
LOCAL_STATE_DIR = os.path.join(os.path.dirname(__file__), "state")
os.makedirs(LOCAL_STATE_DIR, exist_ok=True)


def _safe_state_key(value: Any) -> str:
    return re.sub(r"[^a-zA-Z0-9_-]", "_", str(value or "unknown"))


def _section_state_dir(section_id: str) -> str:
    path = os.path.join(LOCAL_STATE_DIR, _safe_state_key(section_id))
    os.makedirs(path, exist_ok=True)
    return path


def _state_file(section_id: str, file_name: str) -> str:
    return os.path.join(_section_state_dir(section_id), file_name)


def _read_state_json(path: str, default: Any) -> Any:
    try:
        with open(path, "r", encoding="utf-8") as handle:
            data = json.load(handle)
        if isinstance(default, list):
            return data if isinstance(data, list) else list(default)
        if isinstance(default, dict):
            return data if isinstance(data, dict) else dict(default)
        return data
    except FileNotFoundError:
        return default
    except Exception as exc:
        logger.warning("[State] Failed reading %s: %s", path, exc)
        return default


def _write_state_json(path: str, data: Any) -> None:
    try:
        temp_path = f"{path}.tmp"
        with open(temp_path, "w", encoding="utf-8") as handle:
            json.dump(data, handle, ensure_ascii=True, indent=2)
        os.replace(temp_path, path)
    except Exception as exc:
        logger.warning("[State] Failed writing %s: %s", path, exc)


def _sort_records(records: List[Dict[str, Any]], key: str = "created_at", reverse: bool = True) -> List[Dict[str, Any]]:
    return sorted(records, key=lambda item: item.get(key) or "", reverse=reverse)


def _iter_local_section_ids() -> List[str]:
    try:
        return [
            entry
            for entry in os.listdir(LOCAL_STATE_DIR)
            if os.path.isdir(os.path.join(LOCAL_STATE_DIR, entry))
        ]
    except FileNotFoundError:
        return []


def load_persisted_documents(section_id: str) -> List[Dict[str, Any]]:
    return _read_state_json(_state_file(section_id, "documents.json"), [])


def save_persisted_documents(section_id: str, documents: List[Dict[str, Any]]) -> None:
    ordered = _sort_records(documents, key="created_at", reverse=True)
    _write_state_json(_state_file(section_id, "documents.json"), ordered)
    memory_documents[section_id] = ordered


def persist_document_record(section_id: str, doc_record: Dict[str, Any]) -> Dict[str, Any]:
    documents = load_persisted_documents(section_id)
    updated = False
    for index, existing in enumerate(documents):
        if existing.get("id") == doc_record.get("id"):
            documents[index] = {**existing, **doc_record}
            updated = True
            break
    if not updated:
        documents.insert(0, doc_record)
    save_persisted_documents(section_id, documents)
    return doc_record


def update_persisted_document(doc_id: str, patch: Dict[str, Any], section_id: Optional[str] = None) -> Optional[Dict[str, Any]]:
    section_ids = [_safe_state_key(section_id)] if section_id else _iter_local_section_ids()
    for local_section_id in section_ids:
        documents = load_persisted_documents(local_section_id)
        for index, existing in enumerate(documents):
            if existing.get("id") == doc_id:
                documents[index] = {**existing, **patch}
                save_persisted_documents(local_section_id, documents)
                return documents[index]
    return None


def delete_persisted_document(doc_id: str) -> Optional[Dict[str, Any]]:
    for section_id in _iter_local_section_ids():
        documents = load_persisted_documents(section_id)
        filtered = [doc for doc in documents if doc.get("id") != doc_id]
        if len(filtered) != len(documents):
            removed = next((doc for doc in documents if doc.get("id") == doc_id), None)
            save_persisted_documents(section_id, filtered)
            return removed
    return None


def load_persisted_messages(section_id: str) -> List[Dict[str, Any]]:
    return _read_state_json(_state_file(section_id, "messages.json"), [])


def save_persisted_messages(section_id: str, messages: List[Dict[str, Any]]) -> None:
    ordered = _sort_records(messages, key="created_at", reverse=False)
    _write_state_json(_state_file(section_id, "messages.json"), ordered)
    memory_messages[section_id] = ordered


def persist_message_record(section_id: str, msg_record: Dict[str, Any]) -> Dict[str, Any]:
    messages = load_persisted_messages(section_id)
    updated = False
    for index, existing in enumerate(messages):
        if existing.get("id") == msg_record.get("id"):
            messages[index] = {**existing, **msg_record}
            updated = True
            break
    if not updated:
        messages.append(msg_record)
    save_persisted_messages(section_id, messages)
    return msg_record


def merge_records(primary: List[Dict[str, Any]], secondary: List[Dict[str, Any]], sort_key: str, reverse: bool) -> List[Dict[str, Any]]:
    merged: Dict[str, Dict[str, Any]] = {}
    loose: List[Dict[str, Any]] = []

    for record in primary or []:
        record_id = record.get("id")
        if not record_id:
            loose.append(record)
            continue
        merged[record_id] = dict(record)

    for record in secondary or []:
        record_id = record.get("id")
        if not record_id:
            loose.append(record)
            continue
        if record_id in merged:
            merged[record_id] = {**merged[record_id], **record}
        else:
            merged[record_id] = dict(record)

    result = list(merged.values()) + loose
    return _sort_records(result, key=sort_key, reverse=reverse)


def store_section_message(msg_record: Dict[str, Any], user_id: Optional[str] = None) -> Dict[str, Any]:
    section_id = str(msg_record.get("section_id") or "")
    if not section_id:
        return msg_record

    persist_message_record(section_id, msg_record)

    if supabase_client and user_id:
        try:
            supabase_client.table("chat_messages").insert({**msg_record, "user_id": user_id}).execute()
        except Exception as exc:
            logger.warning("[Messages] DB save error: %s", exc)

    return msg_record


@app.on_event("startup")
async def startup_checks():
    """Log runtime readiness checks for easier debugging."""
    logger.info("[Startup] API booting...")
    if supabase_client:
        bucket_status = verify_supabase_bucket(SUPABASE_BUCKET)
        logger.info("[Startup] Supabase bucket '%s' status: %s", SUPABASE_BUCKET, bucket_status)
    else:
        logger.warning("[Startup] Supabase client unavailable. Uploads will use local fallback storage.")


# ══════════════════════════════════════════════
# Pydantic Models
# ══════════════════════════════════════════════

class ChatRequest(BaseModel):
    question: str
    context: str

class WebsiteRequest(BaseModel):
    url: str
    section_id: Optional[str] = None

class CopiedTextRequest(BaseModel):
    text: str
    title: Optional[str] = "Pasted Text"
    section_id: Optional[str] = None

class MessageRequest(BaseModel):
    section_id: Optional[str] = None
    role: str
    content: str

class SectionUpdate(BaseModel):
    title: Optional[str] = None

class AIToolRequest(BaseModel):
    text: str


class AnalyzeRequest(BaseModel):
    document_id: Optional[str] = None
    section_id: Optional[str] = None
    file_name: Optional[str] = None
    extracted_text: Optional[str] = None


class TTSPrepareRequest(BaseModel):
    text: Optional[str] = ""
    document_id: Optional[str] = None


# ══════════════════════════════════════════════
# Helpers
# ══════════════════════════════════════════════

def get_user_id(authorization: Optional[str] = None) -> Optional[str]:
    """Extract user ID from the Supabase JWT token."""
    if not authorization or not supabase_client:
        return None
    try:
        token = authorization.replace("Bearer ", "")
        user_resp = supabase_client.auth.get_user(token)
        if user_resp and user_resp.user:
            return str(user_resp.user.id)
    except Exception as e:
        logger.warning("[Auth] Token validation failed: %s", e)
    return None


def normalize_and_validate_url(raw_url: str) -> str:
    """Validate incoming URL and normalize missing scheme."""
    url = (raw_url or "").strip()
    if not url:
        raise HTTPException(status_code=400, detail="URL is required")

    if not url.startswith(("http://", "https://")):
        url = f"https://{url}"

    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise HTTPException(status_code=400, detail="Invalid URL format")

    return url


def verify_supabase_bucket(bucket_name: str = SUPABASE_BUCKET) -> dict:
    """Verify storage bucket exists. If service role key is available, try to create missing bucket."""
    if not SUPABASE_URL:
        return {"ok": False, "reason": "SUPABASE_URL missing"}

    api_key_for_check = SUPABASE_SERVICE_KEY or SUPABASE_ANON_KEY
    if not api_key_for_check:
        return {
            "ok": False,
            "verified": False,
            "reason": "No Supabase key available to verify bucket",
        }

    headers = {
        "apikey": api_key_for_check,
        "Authorization": f"Bearer {api_key_for_check}",
        "Content-Type": "application/json",
    }

    try:
        bucket_resp = requests.get(
            f"{SUPABASE_URL}/storage/v1/bucket/{bucket_name}",
            headers=headers,
            timeout=10,
        )

        if bucket_resp.status_code == 200:
            bucket_data = bucket_resp.json()
            return {
                "ok": True,
                "verified": True,
                "exists": True,
                "public": bool(bucket_data.get("public", False)),
            }

        if bucket_resp.status_code == 404:
            if not SUPABASE_SERVICE_KEY:
                return {
                    "ok": False,
                    "verified": True,
                    "reason": "Bucket does not exist and SUPABASE_SERVICE_ROLE_KEY is required to auto-create it",
                }

            create_resp = requests.post(
                f"{SUPABASE_URL}/storage/v1/bucket",
                headers=headers,
                json={"id": bucket_name, "name": bucket_name, "public": True},
                timeout=10,
            )
            if create_resp.status_code in (200, 201):
                return {
                    "ok": True,
                    "verified": True,
                    "exists": True,
                    "public": True,
                    "created": True,
                }
            return {
                "ok": False,
                "verified": True,
                "reason": f"Bucket create failed: {create_resp.status_code} {create_resp.text}",
            }

        # Supabase sometimes returns HTTP 400 with payload statusCode=404 for missing buckets.
        if bucket_resp.status_code == 400:
            try:
                payload = bucket_resp.json()
            except Exception:
                payload = {}

            if str(payload.get("statusCode")) == "404":
                if not SUPABASE_SERVICE_KEY:
                    return {
                        "ok": False,
                        "verified": True,
                        "reason": "Bucket does not exist. Set SUPABASE_SERVICE_ROLE_KEY to auto-create it or create it manually in Supabase Storage.",
                    }

                create_resp = requests.post(
                    f"{SUPABASE_URL}/storage/v1/bucket",
                    headers=headers,
                    json={"id": bucket_name, "name": bucket_name, "public": True},
                    timeout=10,
                )
                if create_resp.status_code in (200, 201):
                    return {
                        "ok": True,
                        "verified": True,
                        "exists": True,
                        "public": True,
                        "created": True,
                    }

                return {
                    "ok": False,
                    "verified": True,
                    "reason": f"Bucket create failed: {create_resp.status_code} {create_resp.text}",
                }

        if bucket_resp.status_code in (401, 403):
            return {
                "ok": False,
                "verified": False,
                "reason": "Insufficient permissions to verify bucket metadata. Set SUPABASE_SERVICE_ROLE_KEY.",
            }

        return {
            "ok": False,
            "verified": True,
            "reason": f"Bucket lookup failed: {bucket_resp.status_code} {bucket_resp.text}",
        }
    except Exception as exc:
        return {"ok": False, "verified": True, "reason": str(exc)}


def extract_public_url(public_result, storage_path: str, bucket_name: str = SUPABASE_BUCKET) -> str:
    """Normalize supabase storage get_public_url response into a string URL."""
    if isinstance(public_result, str):
        return public_result

    if isinstance(public_result, dict):
        if public_result.get("publicUrl"):
            return public_result.get("publicUrl")
        if public_result.get("publicURL"):
            return public_result.get("publicURL")
        data = public_result.get("data")
        if isinstance(data, dict):
            if data.get("publicUrl"):
                return data.get("publicUrl")
            if data.get("publicURL"):
                return data.get("publicURL")

    return f"{SUPABASE_URL}/storage/v1/object/public/{bucket_name}/{storage_path}"


def get_document_payload(doc_id: str, section_id: Optional[str] = None) -> Optional[Dict[str, Any]]:
    """Load document metadata + extracted text from DB or in-memory fallback."""
    if supabase_client:
        try:
            query = supabase_client.table("documents").select("id, section_id, file_name, file_type, file_url, extracted_text")
            query = query.eq("id", doc_id)
            if section_id:
                query = query.eq("section_id", section_id)
            result = query.single().execute()
            if result and result.data:
                return result.data
        except Exception as exc:
            logger.warning("[Analyze] Document lookup failed in DB: %s", exc)

    if section_id:
        for doc in load_persisted_documents(section_id):
            if doc.get("id") == doc_id:
                return doc

    for local_section_id in _iter_local_section_ids():
        for doc in load_persisted_documents(local_section_id):
            if doc.get("id") == doc_id:
                return doc

    if section_id and section_id in memory_documents:
        for doc in memory_documents[section_id]:
            if doc.get("id") == doc_id:
                return doc
    else:
        for section_docs in memory_documents.values():
            for doc in section_docs:
                if doc.get("id") == doc_id:
                    return doc
    return None


def prepare_tts_text(raw_text: str, max_chars: int = 5000) -> Dict[str, Any]:
    """Normalize text for speech playback and estimate duration."""
    text = (raw_text or "").strip()
    if not text:
        return {
            "text": "No text content available for this document.",
            "char_count": 41,
            "word_count": 7,
            "estimated_duration_seconds": 4,
        }

    tts_text = text[:max_chars]
    tts_text = re.sub(r"[^\w\s.,!?;:\-\'\"()\n]", " ", tts_text)
    tts_text = re.sub(r"\s+", " ", tts_text).strip()
    word_count = len(tts_text.split())
    duration_seconds = (word_count / 150) * 60
    return {
        "text": tts_text,
        "char_count": len(tts_text),
        "word_count": word_count,
        "estimated_duration_seconds": round(duration_seconds, 2),
    }


def format_number_compact(value: Any) -> str:
    try:
        num = int(value)
    except Exception:
        return "0"

    if num >= 1_000_000_000:
        return f"{num / 1_000_000_000:.1f}B"
    if num >= 1_000_000:
        return f"{num / 1_000_000:.1f}M"
    if num >= 1_000:
        return f"{num / 1_000:.1f}K"
    return str(num)


def parse_iso8601_duration_to_hms(duration: str) -> str:
    """Convert YouTube ISO-8601 duration (PT#H#M#S) to HH:MM:SS/MM:SS."""
    pattern = re.compile(r"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?")
    match = pattern.fullmatch(duration or "")
    if not match:
        return "0:00"
    hours = int(match.group(1) or 0)
    minutes = int(match.group(2) or 0)
    seconds = int(match.group(3) or 0)

    if hours > 0:
        return f"{hours}:{minutes:02d}:{seconds:02d}"
    return f"{minutes}:{seconds:02d}"


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract text from PDF bytes using PyMuPDF."""
    try:
        doc = fitz.open(stream=file_bytes, filetype="pdf")
        text = ""
        for page in doc:
            text += page.get_text()
        doc.close()
        return text.strip()
    except Exception as fitz_error:
        logger.warning("[PDF] PyMuPDF extraction failed: %s. Falling back to pypdf.", fitz_error)
        try:
            reader = PdfReader(BytesIO(file_bytes))
            extracted = []
            for page in reader.pages:
                extracted.append(page.extract_text() or "")
            return "\n".join(extracted).strip()
        except Exception as pypdf_error:
            logger.error("[PDF] pypdf fallback extraction failed: %s", pypdf_error)
            return ""


def extract_text_from_file(file_bytes: bytes, filename: str) -> str:
    """Extract text content from various file types."""
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    
    if ext == "pdf":
        return extract_text_from_pdf(file_bytes)
    elif ext in ("txt", "md", "csv", "json", "log", "py", "js", "html", "css"):
        try:
            return file_bytes.decode("utf-8", errors="ignore").strip()
        except:
            return ""
    elif ext in ("doc", "docx"):
        # Basic extraction — for full support, add python-docx
        try:
            return file_bytes.decode("utf-8", errors="ignore").strip()
        except:
            return ""
    else:
        return ""


def detect_file_type(filename: str) -> str:
    """Detect file type category from filename."""
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    if ext == "pdf":
        return "pdf"
    elif ext in ("png", "jpg", "jpeg", "gif", "webp", "bmp", "svg"):
        return "image"
    elif ext in ("mp4", "webm", "avi", "mov", "mkv"):
        return "video"
    elif ext in ("mp3", "wav", "ogg", "m4a", "flac", "aac"):
        return "audio"
    elif ext in ("txt", "md", "csv", "json", "log", "py", "js", "html", "css", "doc", "docx"):
        return "text"
    else:
        return "text"


COMMON_STOP_WORDS = {
    "the", "a", "an", "and", "or", "to", "of", "in", "on", "for", "with", "is", "are", "was", "were", "be", "as", "at", "by",
    "it", "this", "that", "from", "we", "you", "your", "our", "their", "they", "he", "she", "his", "her", "them", "can", "will",
    "about", "into", "than", "then", "there", "here", "such", "using", "used", "also", "more", "most", "these", "those", "which",
    "what", "when", "where", "why", "how", "over", "under", "after", "before", "while", "all", "any", "both", "each", "few", "many",
}


def _extract_json_block(raw_text: str) -> str:
    text = (raw_text or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    return text.strip()


def generate_with_gemini(prompt: str) -> str:
    """Generate content with Gemini using model fallback sequence."""
    if not GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY not configured")

    last_error = None
    tried = []
    for model_name in [m for m in GEMINI_MODEL_CANDIDATES if m]:
        try:
            tried.append(model_name)
            model = genai.GenerativeModel(model_name)
            resp = model.generate_content(prompt)
            text = (resp.text or "").strip()
            if text:
                logger.info("[Gemini] Used model=%s", model_name)
                return text
        except Exception as exc:
            last_error = exc
            logger.warning("[Gemini] Model %s failed: %s", model_name, exc)

    raise RuntimeError(f"All Gemini models failed ({tried}): {last_error}")


def extract_keywords_fallback(text: str, max_items: int = 6) -> List[str]:
    tokens = re.findall(r"[A-Za-z][A-Za-z0-9_-]{2,}", text.lower())
    filtered = [t for t in tokens if t not in COMMON_STOP_WORDS]
    counts = Counter(filtered)
    return [word for word, _ in counts.most_common(max_items)]


def summarize_fallback(text: str) -> Dict[str, Any]:
    clean = re.sub(r"\s+", " ", (text or "")).strip()
    sentences = re.split(r"(?<=[.!?])\s+", clean)
    summary = " ".join(sentences[:3]).strip()
    if not summary:
        summary = (clean[:300] + "...") if len(clean) > 300 else clean
    key_points = [s.strip() for s in sentences[:5] if s.strip()][:5]
    keywords = extract_keywords_fallback(clean)
    return {
        "summary": summary or "No summary available.",
        "key_points": key_points if key_points else ["No key points available."],
        "keywords": keywords,
    }


def extract_text_field(node: Any) -> str:
    """Extract plain text from YouTube renderer text fields."""
    if isinstance(node, dict):
        simple = node.get("simpleText")
        if isinstance(simple, str) and simple.strip():
            return simple.strip()

        runs = node.get("runs")
        if isinstance(runs, list):
            text = "".join((item.get("text") or "") for item in runs if isinstance(item, dict)).strip()
            if text:
                return text

    return ""


def extract_json_object_after_marker(page: str, marker: str) -> Optional[str]:
    """Find and return a balanced JSON object string that appears after a marker."""
    start_marker = page.find(marker)
    if start_marker == -1:
        return None

    start_brace = page.find("{", start_marker)
    if start_brace == -1:
        return None

    depth = 0
    in_string = False
    escaped = False

    for idx in range(start_brace, len(page)):
        ch = page[idx]

        if in_string:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == '"':
                in_string = False
            continue

        if ch == '"':
            in_string = True
            continue

        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return page[start_brace:idx + 1]

    return None


def extract_yt_initial_data(page: str) -> Optional[Dict[str, Any]]:
    """Extract ytInitialData object from YouTube search HTML."""
    markers = [
        "var ytInitialData = ",
        "window['ytInitialData'] = ",
        "window[\"ytInitialData\"] = ",
        "ytInitialData = ",
    ]

    for marker in markers:
        json_text = extract_json_object_after_marker(page, marker)
        if not json_text:
            continue

        try:
            return json.loads(json_text)
        except Exception:
            continue

    return None


def iter_video_renderers(node: Any):
    """Recursively yield all videoRenderer objects from ytInitialData."""
    if isinstance(node, dict):
        vr = node.get("videoRenderer")
        if isinstance(vr, dict):
            yield vr
        for value in node.values():
            yield from iter_video_renderers(value)
    elif isinstance(node, list):
        for item in node:
            yield from iter_video_renderers(item)


def fetch_youtube_video_results(query: str, max_results: int = 8) -> List[Dict[str, str]]:
    """Fetch related YouTube videos with metadata by parsing YouTube search page data."""
    resp = requests.get(
        "https://www.youtube.com/results",
        params={"search_query": query},
        timeout=12,
        headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            "Accept-Language": "en-US,en;q=0.9",
        },
    )
    resp.raise_for_status()

    payload = extract_yt_initial_data(resp.text)
    if not payload:
        return []

    videos: List[Dict[str, str]] = []
    seen_ids = set()

    for renderer in iter_video_renderers(payload):
        video_id = renderer.get("videoId")
        if not isinstance(video_id, str) or not video_id or video_id in seen_ids:
            continue

        seen_ids.add(video_id)

        title = extract_text_field(renderer.get("title")) or "Untitled video"
        thumbs = (renderer.get("thumbnail") or {}).get("thumbnails") or []
        thumb_url = ""
        if isinstance(thumbs, list) and thumbs:
            thumb_url = (thumbs[-1] or {}).get("url") or ""
        if not thumb_url:
            thumb_url = f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"

        watch_url = f"https://www.youtube.com/watch?v={video_id}"
        embed_url = f"https://www.youtube.com/embed/{video_id}"

        videos.append({
            "id": video_id,
            "title": title,
            "thumbnail_url": thumb_url,
            "watch_url": watch_url,
            "embed_url": embed_url,
            "channel": extract_text_field(renderer.get("ownerText")),
            "duration": extract_text_field(renderer.get("lengthText")),
            "views": extract_text_field(renderer.get("viewCountText")),
            "published": extract_text_field(renderer.get("publishedTimeText")),
        })

        if len(videos) >= max_results:
            break

    return videos


def format_analysis_markdown(summary: str, key_points: List[str], keywords: List[str]) -> str:
    lines = [
        "## Summary",
        summary.strip() if summary else "No summary generated.",
        "",
        "## Key Points",
    ]
    for kp in key_points or []:
        lines.append(f"- {kp}")

    if keywords:
        lines.extend(["", "## Keywords", f"{', '.join(keywords)}"])

    return "\n".join(lines).strip()


def generate_structured_analysis(text: str, file_name: str = "") -> Dict[str, Any]:
    if not text or len(text.strip()) < 20:
        fallback = summarize_fallback(text)
        markdown = format_analysis_markdown(fallback["summary"], fallback["key_points"], fallback["keywords"])
        return {**fallback, "analysis_markdown": markdown, "source": "fallback"}

    excerpt = text[:12000]

    if not GEMINI_API_KEY:
        fallback = summarize_fallback(excerpt)
        markdown = format_analysis_markdown(fallback["summary"], fallback["key_points"], fallback["keywords"])
        return {**fallback, "analysis_markdown": markdown, "source": "fallback-no-key"}

    prompt = f"""Analyze the uploaded document and return ONLY valid JSON.

Document name: {file_name or 'Untitled'}
Document content:
{excerpt}

Return exactly this JSON shape:
{{
  "summary": "A concise 4-8 sentence summary",
  "key_points": ["Point 1", "Point 2", "Point 3", "Point 4"],
  "keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"]
}}

Rules:
- No markdown
- No extra commentary
- key_points must contain 4 to 8 items
- keywords must contain 4 to 8 short items
"""

    try:
        raw = generate_with_gemini(prompt)
        parsed = json.loads(_extract_json_block(raw))

        summary = str(parsed.get("summary", "")).strip()
        key_points = [str(x).strip() for x in parsed.get("key_points", []) if str(x).strip()]
        keywords = [str(x).strip() for x in parsed.get("keywords", []) if str(x).strip()]

        if not summary:
            raise ValueError("Missing summary in AI response")
        if not key_points:
            raise ValueError("Missing key_points in AI response")

        if not keywords:
            keywords = extract_keywords_fallback(excerpt)

        markdown = format_analysis_markdown(summary, key_points, keywords)
        return {
            "summary": summary,
            "key_points": key_points,
            "keywords": keywords,
            "analysis_markdown": markdown,
            "source": "gemini",
        }
    except Exception as exc:
        logger.error("[Analyze] Structured analysis failed, using fallback: %s", exc)
        fallback = summarize_fallback(excerpt)
        markdown = format_analysis_markdown(fallback["summary"], fallback["key_points"], fallback["keywords"])
        return {**fallback, "analysis_markdown": markdown, "source": "fallback-error"}


def analyze_with_gemini(text: str, file_name: str = "") -> dict:
    """Backward-compatible wrapper returning markdown content + keyword string."""
    analysis = generate_structured_analysis(text, file_name)
    return {
        "content": analysis["analysis_markdown"],
        "keywords": ", ".join(analysis.get("keywords", [])),
    }


def extract_youtube_id(url: str) -> Optional[str]:
    """Extract YouTube video ID from various URL formats."""
    patterns = [
        r'(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})',
        r'^([a-zA-Z0-9_-]{11})$',
    ]
    for pattern in patterns:
        match = re.search(pattern, url)
        if match:
            return match.group(1)
    return None


def is_youtube_url(url: str) -> bool:
    """Check if URL is a YouTube URL."""
    return bool(re.search(r'(youtube\.com|youtu\.be)', url))


def fetch_website_content(url: str) -> dict:
    """Fetch and extract readable text content from a website URL."""
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.5",
    }
    
    try:
        resp = requests.get(url, headers=headers, timeout=15, allow_redirects=True)
        resp.raise_for_status()

        html = resp.text
        title = ""
        text = ""

        # Prefer readability extraction for better article text.
        if ReadabilityDocument:
            try:
                readable_doc = ReadabilityDocument(html)
                title = (readable_doc.short_title() or readable_doc.title() or "").strip()
                readable_html = readable_doc.summary(html_partial=True)
                readable_soup = BeautifulSoup(readable_html, "html.parser")
                text = readable_soup.get_text(separator="\n", strip=True)
            except Exception as readability_error:
                logger.warning("[Website] Readability extraction failed: %s. Using BeautifulSoup fallback.", readability_error)

        if not text:
            soup = BeautifulSoup(html, "html.parser")

            # Remove script, style, nav, footer, header elements
            for tag in soup(["script", "style", "nav", "footer", "header", "aside", "form", "iframe", "noscript"]):
                tag.decompose()

            if not title and soup.title:
                title = (soup.title.string or "").strip()

            # Try to get main content area
            main_content = (
                soup.find("main")
                or soup.find("article")
                or soup.find("div", {"id": "content"})
                or soup.find("div", {"class": "content"})
            )

            if main_content:
                text = main_content.get_text(separator="\n", strip=True)
            else:
                text = soup.get_text(separator="\n", strip=True)

        # Clean up whitespace
        lines = [line.strip() for line in text.splitlines() if line.strip()]
        text = "\n".join(lines)
        
        # Truncate if too long
        if len(text) > 15000:
            text = text[:15000] + "\n\n[Content truncated...]"
        
        return {
            "title": title.strip() or url,
            "text": text,
            "url": url,
            "status_code": resp.status_code,
        }
    except requests.exceptions.Timeout:
        raise HTTPException(status_code=408, detail="Website took too long to respond (timeout after 15s)")
    except requests.exceptions.ConnectionError:
        raise HTTPException(status_code=502, detail=f"Could not connect to {url}. Check that the URL is correct.")
    except requests.exceptions.HTTPError as e:
        raise HTTPException(status_code=502, detail=f"Website returned error: {e.response.status_code}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch website: {str(e)}")


# ══════════════════════════════════════════════
# Static file serving for uploaded files
# ══════════════════════════════════════════════

@app.get("/uploads/{file_path:path}")
async def serve_upload(file_path: str):
    """Serve uploaded files."""
    full_path = os.path.join(UPLOAD_DIR, file_path)
    if not os.path.exists(full_path):
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(full_path)


# ══════════════════════════════════════════════
# SECTIONS CRUD
# ══════════════════════════════════════════════

@app.get("/api/sections/{section_id}")
async def get_section(section_id: str, authorization: Optional[str] = Header(None)):
    """Get a section by ID."""
    if supabase_client:
        try:
            result = supabase_client.table("sections").select("*").eq("id", section_id).single().execute()
            return result.data
        except Exception as e:
            print(f"[Section] Fetch error: {e}")
    
    # Fallback
    return {"id": section_id, "title": "Untitled", "created_at": datetime.utcnow().isoformat()}


@app.patch("/api/sections/{section_id}")
async def update_section(section_id: str, body: SectionUpdate, authorization: Optional[str] = Header(None)):
    """Update section title."""
    if supabase_client and body.title:
        try:
            result = supabase_client.table("sections").update({
                "title": body.title,
                "updated_at": datetime.utcnow().isoformat()
            }).eq("id", section_id).execute()
            return {"success": True}
        except Exception as e:
            print(f"[Section] Update error: {e}")
    return {"success": True}


# ══════════════════════════════════════════════
# DOCUMENTS — Upload, List, Delete
# ══════════════════════════════════════════════

@app.get("/api/sections/{section_id}/documents")
async def get_documents(section_id: str, authorization: Optional[str] = Header(None)):
    """List all documents in a section."""
    remote_docs: List[Dict[str, Any]] = []
    if supabase_client:
        try:
            result = supabase_client.table("documents").select("*").eq("section_id", section_id).order("created_at", desc=True).execute()
            remote_docs = result.data or []
        except Exception as e:
            print(f"[Documents] List error: {e}")

    local_docs = load_persisted_documents(section_id)
    merged_docs = merge_records(remote_docs, local_docs, sort_key="created_at", reverse=True)
    if merged_docs:
        memory_documents[section_id] = merged_docs
        return merged_docs

    return memory_documents.get(section_id, [])


@app.post("/api/sections/{section_id}/documents")
async def upload_document(
    section_id: str,
    file: UploadFile = File(...),
    authorization: Optional[str] = Header(None)
):
    """Upload a file, extract text, analyze with AI, and store."""
    if not file or not file.filename:
        raise HTTPException(status_code=400, detail="No file was provided")

    doc_id = str(uuid.uuid4())
    user_id = get_user_id(authorization)

    logger.info("[Upload] Starting: %s (%s bytes) -> section %s", file.filename, file.size or "unknown", section_id)
    
    try:
        # Read file
        file_bytes = await file.read()
        if not file_bytes:
            raise HTTPException(status_code=400, detail="Uploaded file is empty")

        file_size = len(file_bytes)
        file_type = detect_file_type(file.filename)

        logger.info("[Upload] File type=%s size=%s", file_type, file_size)
        
        # Extract text
        extracted_text = extract_text_from_file(file_bytes, file.filename)
        logger.info("[Upload] Extracted text chars=%s", len(extracted_text))
        
        # Store file
        file_url = ""
        storage_backend = "local"
        storage_warning = ""

        if supabase_client:
            bucket_status = verify_supabase_bucket(SUPABASE_BUCKET)
            logger.info("[Upload] Bucket check for '%s': %s", SUPABASE_BUCKET, bucket_status)

            try:
                safe_name = re.sub(r"[^a-zA-Z0-9._-]", "_", file.filename)
                storage_path = f"{user_id or 'anonymous'}/{section_id}/{doc_id}_{safe_name}"

                if SUPABASE_SERVICE_KEY:
                    # Preferred path: service role key (server-to-server upload).
                    upload_result = supabase_client.storage.from_(SUPABASE_BUCKET).upload(
                        storage_path,
                        file_bytes,
                        file_options={"content-type": file.content_type or "application/octet-stream"}
                    )
                    url_result = supabase_client.storage.from_(SUPABASE_BUCKET).get_public_url(storage_path)
                    file_url = extract_public_url(url_result, storage_path, SUPABASE_BUCKET)
                    logger.debug("[Upload] Raw upload_result=%s url_result=%s", upload_result, url_result)
                else:
                    # Fallback path: authenticated user upload via REST (anon key + user JWT).
                    auth_token = ""
                    if authorization and authorization.startswith("Bearer "):
                        auth_token = authorization.replace("Bearer ", "", 1).strip()

                    if not (SUPABASE_ANON_KEY and auth_token):
                        raise Exception(
                            "Supabase upload needs SUPABASE_SERVICE_ROLE_KEY, or a user Authorization token together with SUPABASE_ANON_KEY"
                        )

                    upload_resp = requests.post(
                        f"{SUPABASE_URL}/storage/v1/object/{SUPABASE_BUCKET}/{storage_path}",
                        headers={
                            "apikey": SUPABASE_ANON_KEY,
                            "Authorization": f"Bearer {auth_token}",
                            "Content-Type": file.content_type or "application/octet-stream",
                            "x-upsert": "false",
                        },
                        data=file_bytes,
                        timeout=30,
                    )

                    if upload_resp.status_code not in (200, 201):
                        raise Exception(f"REST upload failed: {upload_resp.status_code} {upload_resp.text}")

                    file_url = f"{SUPABASE_URL}/storage/v1/object/public/{SUPABASE_BUCKET}/{storage_path}"

                storage_backend = "supabase"
                logger.info("[Upload] Supabase upload successful path=%s public_url=%s", storage_path, bool(file_url))
            except Exception as storage_error:
                storage_warning = f"Supabase upload failed: {storage_error}"
                logger.warning("[Upload] %s. Falling back to local storage.", storage_warning)

        if not file_url:
            # Local fallback
            safe_name = re.sub(r"[^a-zA-Z0-9._-]", "_", file.filename)
            local_file_name = f"{doc_id}_{safe_name}"
            local_path = os.path.join(UPLOAD_DIR, local_file_name)
            with open(local_path, "wb") as f:
                f.write(file_bytes)
            file_url = f"/uploads/{local_file_name}"
            storage_backend = "local"
            logger.info("[Upload] Stored locally path=%s", local_path)
        
        analysis = {
            "content": "Upload complete. Analysis pending.",
            "keywords": ", ".join(extract_keywords_fallback(extracted_text, max_items=5)),
            "summary": "",
            "key_points": [],
        }
        
        # Build document record
        doc_record = {
            "id": doc_id,
            "section_id": section_id,
            "file_name": file.filename,
            "file_type": file_type,
            "file_url": file_url,
            "file_size_bytes": file_size,
            "extracted_text": extracted_text[:50000],  # Limit stored text
            "status": "ready",
            "analysis": analysis,
            "analysis_status": "pending",
            "storage_backend": storage_backend,
            "created_at": datetime.utcnow().isoformat(),
        }

        if storage_warning:
            doc_record["storage_warning"] = storage_warning
        
        # Save to database
        if supabase_client and user_id:
            try:
                db_record = {
                    "id": doc_id,
                    "section_id": section_id,
                    "user_id": user_id,
                    "file_name": file.filename,
                    "file_type": file_type,
                    "file_url": file_url,
                    "file_size_bytes": file_size,
                    "extracted_text": extracted_text[:50000],
                }
                supabase_client.table("documents").insert(db_record).execute()
                logger.info("[Upload] Saved to Supabase DB id=%s", doc_id)
            except Exception as e:
                logger.warning("[Upload] DB save error: %s", e)

        persist_document_record(section_id, doc_record)
        
        logger.info("[Upload] Complete: %s", file.filename)
        return doc_record
        
    except HTTPException:
        raise
    except Exception as e:
        error_detail = f"Upload failed for {file.filename}: {str(e)}"
        logger.error("[Upload] ERROR: %s", error_detail)
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=error_detail)


@app.post("/api/analyze")
async def analyze_document(body: AnalyzeRequest, authorization: Optional[str] = Header(None)):
    """Generate summary/key points/keywords for a document or raw text."""
    extracted_text = (body.extracted_text or "").strip()
    section_id = body.section_id
    file_name = body.file_name or "Document"

    if not extracted_text:
        if not body.document_id:
            raise HTTPException(status_code=400, detail="document_id or extracted_text is required")

        doc = get_document_payload(body.document_id, section_id)
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found")

        extracted_text = (doc.get("extracted_text") or "").strip()
        section_id = section_id or doc.get("section_id")
        file_name = body.file_name or doc.get("file_name") or "Document"

    analysis = generate_structured_analysis(extracted_text, file_name)

    # Best-effort save analysis message for chat continuity.
    analysis_markdown = analysis.get("analysis_markdown") or ""
    user_id = get_user_id(authorization)
    if section_id and analysis_markdown:
        msg_record = {
            "id": str(uuid.uuid4()),
            "section_id": section_id,
            "role": "assistant",
            "content": analysis_markdown,
            "created_at": datetime.utcnow().isoformat(),
        }
        store_section_message(msg_record, user_id=user_id)

    # Update persisted/local document cache with latest analysis.
    if body.document_id:
        doc_patch = {
            "analysis": {
                "content": analysis.get("analysis_markdown", ""),
                "keywords": ", ".join(analysis.get("keywords", [])),
                "summary": analysis.get("summary", ""),
                "key_points": analysis.get("key_points", []),
            },
            "analysis_status": "ready",
        }
        update_persisted_document(body.document_id, doc_patch, section_id=section_id)
        for section_docs in memory_documents.values():
            for doc in section_docs:
                if doc.get("id") == body.document_id:
                    doc.update(doc_patch)
                    break

    return {
        "success": True,
        "document_id": body.document_id,
        "section_id": section_id,
        "file_name": file_name,
        "summary": analysis.get("summary", ""),
        "key_points": analysis.get("key_points", []),
        "keywords": analysis.get("keywords", []),
        "analysis_markdown": analysis.get("analysis_markdown", ""),
        "source": analysis.get("source", "unknown"),
    }


@app.post("/api/tts/prepare")
async def tts_prepare(body: TTSPrepareRequest):
    """Prepare clean text for browser speech playback from text or document id."""
    input_text = (body.text or "").strip()
    doc_id = (body.document_id or "").strip()

    if not input_text and not doc_id:
        raise HTTPException(status_code=400, detail="text or document_id is required")

    if not input_text and doc_id:
        doc = get_document_payload(doc_id)
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found")
        input_text = (doc.get("extracted_text") or "").strip()

    tts = prepare_tts_text(input_text)
    return {
        "success": True,
        "document_id": doc_id or None,
        "text": tts["text"],
        "char_count": tts["char_count"],
        "word_count": tts["word_count"],
        "estimated_duration_seconds": tts["estimated_duration_seconds"],
    }


@app.delete("/api/documents/{doc_id}")
async def delete_document(doc_id: str, authorization: Optional[str] = Header(None)):
    """Delete a document."""
    if supabase_client:
        try:
            supabase_client.table("documents").delete().eq("id", doc_id).execute()
            print(f"[Delete] Document {doc_id} deleted from DB")
        except Exception as e:
            print(f"[Delete] Error: {e}")
    else:
        for section_id in memory_documents:
            memory_documents[section_id] = [d for d in memory_documents[section_id] if d["id"] != doc_id]

    removed_doc = delete_persisted_document(doc_id)
    if removed_doc:
        local_url = str(removed_doc.get("file_url") or "")
        if local_url.startswith("/uploads/"):
            local_path = os.path.join(UPLOAD_DIR, os.path.basename(local_url))
            try:
                if os.path.exists(local_path):
                    os.remove(local_path)
            except Exception as exc:
                logger.warning("[Delete] Failed to remove local file %s: %s", local_path, exc)
    
    return {"success": True}


# ══════════════════════════════════════════════
# WEBSITE SCRAPING
# ══════════════════════════════════════════════

async def process_website_source(raw_url: str, section_id: Optional[str], authorization: Optional[str]) -> dict:
    """Fetch website (or YouTube), extract details, and optionally persist as document."""
    url = normalize_and_validate_url(raw_url)
    user_id = get_user_id(authorization)
    doc_id = str(uuid.uuid4())

    logger.info("[Website] Processing url=%s section_id=%s", url, section_id)

    # YouTube source flow
    youtube_id = extract_youtube_id(url)
    if youtube_id or is_youtube_url(url):
        if not youtube_id:
            raise HTTPException(status_code=400, detail="Invalid YouTube URL. Could not extract video ID.")

        title = "YouTube Video"
        extracted_text = ""
        try:
            oembed_url = f"https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={youtube_id}&format=json"
            oembed_resp = requests.get(oembed_url, timeout=10)
            if oembed_resp.status_code == 200:
                oembed_data = oembed_resp.json()
                title = oembed_data.get("title", f"YouTube Video ({youtube_id})")
                author = oembed_data.get("author_name", "Unknown")
                extracted_text = f"YouTube Video: {title}\nChannel: {author}\nVideo ID: {youtube_id}\nURL: {url}"
        except Exception as oembed_error:
            logger.warning("[Website] YouTube oEmbed fetch failed: %s", oembed_error)
            title = f"YouTube Video ({youtube_id})"
            extracted_text = f"YouTube Video ID: {youtube_id}\nURL: {url}"

        analysis = analyze_with_gemini(extracted_text, title) if extracted_text else {
            "content": f"Added YouTube video: **{title}**\n\nYou can watch this video in the Video tab.",
            "keywords": "",
        }

        doc_record = {
            "id": doc_id,
            "section_id": section_id,
            "file_name": title,
            "file_type": "video",
            "file_url": url,
            "file_size_bytes": 0,
            "extracted_text": extracted_text,
            "status": "ready",
            "analysis": analysis,
            "youtube_id": youtube_id,
            "videoId": youtube_id,
            "source_type": "video",
            "created_at": datetime.utcnow().isoformat(),
        }

        if section_id:
            if supabase_client and user_id:
                try:
                    supabase_client.table("documents").insert({
                        "id": doc_id,
                        "section_id": section_id,
                        "user_id": user_id,
                        "file_name": title,
                        "file_type": "video",
                        "file_url": url,
                        "file_size_bytes": 0,
                        "extracted_text": extracted_text,
                    }).execute()
                except Exception as db_error:
                    logger.warning("[Website] DB save error: %s", db_error)
            persist_document_record(section_id, doc_record)
            if analysis.get("content"):
                store_section_message({
                    "id": str(uuid.uuid4()),
                    "section_id": section_id,
                    "role": "assistant",
                    "content": analysis.get("content"),
                    "created_at": datetime.utcnow().isoformat(),
                }, user_id=user_id)

        return doc_record

    # Regular website flow
    website_data = fetch_website_content(url)
    title = website_data["title"]
    extracted_text = website_data["text"]

    logger.info("[Website] Extracted chars=%s title=%s", len(extracted_text), title)
    analysis = analyze_with_gemini(extracted_text, title)

    doc_record = {
        "id": doc_id,
        "section_id": section_id,
        "file_name": title[:100],
        "file_type": "website",
        "file_url": url,
        "file_size_bytes": len(extracted_text),
        "extracted_text": extracted_text,
        "status": "ready",
        "analysis": analysis,
        "source_type": "website",
        "statusCode": website_data.get("status_code", 200),
        "created_at": datetime.utcnow().isoformat(),
    }

    if section_id:
        if supabase_client and user_id:
            try:
                supabase_client.table("documents").insert({
                    "id": doc_id,
                    "section_id": section_id,
                    "user_id": user_id,
                    "file_name": title[:100],
                    "file_type": "website",
                    "file_url": url,
                    "file_size_bytes": len(extracted_text),
                    "extracted_text": extracted_text[:50000],
                }).execute()
            except Exception as db_error:
                logger.warning("[Website] DB save error: %s", db_error)
        persist_document_record(section_id, doc_record)
        if analysis.get("content"):
            store_section_message({
                "id": str(uuid.uuid4()),
                "section_id": section_id,
                "role": "assistant",
                "content": analysis.get("content"),
                "created_at": datetime.utcnow().isoformat(),
            }, user_id=user_id)

    return doc_record

@app.post("/api/sections/{section_id}/website")
async def add_website(section_id: str, body: WebsiteRequest, authorization: Optional[str] = Header(None)):
    """Fetch a website URL, extract content, analyze with AI."""
    try:
        return await process_website_source(body.url, section_id, authorization)
    except HTTPException:
        raise
    except Exception as e:
        error_msg = f"Failed to fetch website: {str(e)}"
        logger.error("[Website] ERROR: %s", error_msg)
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=error_msg)


@app.post("/api/fetch-website")
async def fetch_website_endpoint(body: WebsiteRequest, authorization: Optional[str] = Header(None)):
    """Dedicated server-side website fetch endpoint to avoid frontend CORS issues.
    If section_id is provided, the fetched source is stored as a document.
    """
    try:
        # If section_id is omitted, return parsed metadata without persisting.
        return await process_website_source(body.url, body.section_id, authorization)
    except HTTPException:
        raise
    except Exception as e:
        error_msg = f"Website fetch failed: {str(e)}"
        logger.error("[Website] /api/fetch-website ERROR: %s", error_msg)
        raise HTTPException(status_code=500, detail=error_msg)


# ══════════════════════════════════════════════
# COPIED TEXT
# ══════════════════════════════════════════════

@app.post("/api/sections/{section_id}/copied-text")
async def add_copied_text(section_id: str, body: CopiedTextRequest, authorization: Optional[str] = Header(None)):
    """Add pasted/copied text as a source document."""
    if not body.text.strip():
        raise HTTPException(status_code=400, detail="Text content is required")
    
    user_id = get_user_id(authorization)
    doc_id = str(uuid.uuid4())
    title = body.title or "Pasted Text"
    
    print(f"[CopiedText] Adding: {len(body.text)} chars as '{title}'")
    
    # Analyze with Gemini
    analysis = analyze_with_gemini(body.text, title)
    
    doc_record = {
        "id": doc_id,
        "section_id": section_id,
        "file_name": title,
        "file_type": "text",
        "file_url": "",
        "file_size_bytes": len(body.text),
        "extracted_text": body.text,
        "status": "ready",
        "analysis": analysis,
        "created_at": datetime.utcnow().isoformat(),
    }
    
    # Save to DB
    if supabase_client and user_id:
        try:
            db_record = {
                "id": doc_id,
                "section_id": section_id,
                "user_id": user_id,
                "file_name": title,
                "file_type": "text",
                "file_url": "",
                "file_size_bytes": len(body.text),
                "extracted_text": body.text[:50000],
            }
            supabase_client.table("documents").insert(db_record).execute()
        except Exception as e:
            print(f"[CopiedText] DB save error: {e}")
    persist_document_record(section_id, doc_record)
    if analysis.get("content"):
        store_section_message({
            "id": str(uuid.uuid4()),
            "section_id": section_id,
            "role": "assistant",
            "content": analysis.get("content"),
            "created_at": datetime.utcnow().isoformat(),
        }, user_id=user_id)
    
    print(f"[CopiedText] Source added: {title}")
    return doc_record


# ══════════════════════════════════════════════
# MESSAGES — Chat History
# ══════════════════════════════════════════════

@app.get("/api/sections/{section_id}/messages")
async def get_messages(section_id: str, authorization: Optional[str] = Header(None)):
    """Get chat messages for a section."""
    remote_messages: List[Dict[str, Any]] = []
    if supabase_client:
        try:
            result = supabase_client.table("chat_messages").select("*").eq("section_id", section_id).order("created_at").execute()
            remote_messages = result.data or []
        except Exception as e:
            print(f"[Messages] List error: {e}")

    local_messages = load_persisted_messages(section_id)
    merged_messages = merge_records(remote_messages, local_messages, sort_key="created_at", reverse=False)
    if merged_messages:
        memory_messages[section_id] = merged_messages
        return merged_messages

    return memory_messages.get(section_id, [])


@app.post("/api/sections/{section_id}/messages")
async def save_message(section_id: str, body: MessageRequest, authorization: Optional[str] = Header(None)):
    """Save a chat message."""
    user_id = get_user_id(authorization)
    msg_id = str(uuid.uuid4())
    
    msg_record = {
        "id": msg_id,
        "section_id": section_id,
        "role": body.role,
        "content": body.content,
        "created_at": datetime.utcnow().isoformat(),
    }

    return store_section_message(msg_record, user_id=user_id)


# ══════════════════════════════════════════════
# CHAT — Gemini AI
# ══════════════════════════════════════════════

@app.post("/chat/")
def chat_with_documents(request: ChatRequest):
    """Chat with AI about document context."""
    try:
        if not GEMINI_API_KEY:
            raise HTTPException(status_code=503, detail="AI features are unavailable: GEMINI_API_KEY is not configured")

        prompt = f"""You are NoteFlow AI, an intelligent study assistant.

Use the uploaded document context first. If the answer is not present in the context, still answer using reliable general knowledge.

Response rules:
1) If the answer is supported by the context, answer directly.
2) If the answer is outside the context, start with "Outside your uploaded documents:" and then give a concise, accurate answer.
3) If information is uncertain, clearly say what is uncertain.
4) Keep responses clear and easy to read using short markdown sections or bullets when useful.

Context:
{request.context[:10000]}

Question: {request.question}
"""

        response_text = generate_with_gemini(prompt)
        if not response_text:
            raise HTTPException(status_code=500, detail="Empty response from AI model.")

        return {"response": response_text}
    except HTTPException:
        raise
    except Exception as e:
        error_msg = f"AI request failed: {str(e)}"
        print(f"[Chat] ERROR: {error_msg}")
        raise HTTPException(status_code=500, detail=error_msg)


# ══════════════════════════════════════════════
# AI TOOLS — Summarize, Study Guide, Timeline, FAQ
# ══════════════════════════════════════════════

@app.post("/api/summarize")
async def summarize(body: AIToolRequest):
    """Generate a structured summary."""
    try:
        prompt = f"""Provide a comprehensive, well-structured summary of the following content. Use markdown headings and bullet points.

Content:
{body.text[:10000]}

Create a clear summary with:
- **Overview** (2-3 sentences)
- **Key Points** (bullet points)
- **Main Takeaways** (3-5 items)"""

        if GEMINI_API_KEY:
            text = generate_with_gemini(prompt)
            return {"summary": text or "Could not generate summary."}

        fallback = summarize_fallback(body.text[:10000])
        return {"summary": format_analysis_markdown(fallback["summary"], fallback["key_points"], fallback["keywords"])}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Summarization failed: {str(e)}")


@app.post("/api/study-guide")
async def study_guide(body: AIToolRequest):
    """Generate a study guide."""
    try:
        prompt = f"""Create a comprehensive study guide based on the following content. Format with markdown.

Content:
{body.text[:10000]}

Include:
- **Key Concepts** with definitions
- **Important Facts** to remember
- **Review Questions** (5-8 questions with brief answers)
- **Study Tips** for this material"""

        if not GEMINI_API_KEY:
            raise HTTPException(status_code=503, detail="Study guide requires GEMINI_API_KEY")

        response_text = generate_with_gemini(prompt)
        return {"study_guide": response_text or "Could not generate study guide."}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Study guide generation failed: {str(e)}")


@app.post("/api/timeline")
async def timeline(body: AIToolRequest):
    """Generate a timeline of events/concepts."""
    try:
        prompt = f"""Create a chronological timeline or logical progression of the key events, concepts, or steps described in the following content. Use markdown formatting.

Content:
{body.text[:10000]}

Format as a numbered timeline with dates/stages and descriptions."""

        if not GEMINI_API_KEY:
            raise HTTPException(status_code=503, detail="Timeline generation requires GEMINI_API_KEY")

        response_text = generate_with_gemini(prompt)
        return {"timeline": response_text or "Could not generate timeline."}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Timeline generation failed: {str(e)}")


@app.post("/api/faq")
async def faq(body: AIToolRequest):
    """Generate FAQ from content."""
    try:
        prompt = f"""Generate a comprehensive FAQ (Frequently Asked Questions) based on the following content. Use markdown formatting.

Content:
{body.text[:10000]}

Create 8-10 questions and detailed answers that someone studying this material would want to know."""

        if not GEMINI_API_KEY:
            raise HTTPException(status_code=503, detail="FAQ generation requires GEMINI_API_KEY")

        response_text = generate_with_gemini(prompt)
        return {"faq": response_text or "Could not generate FAQ."}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"FAQ generation failed: {str(e)}")


# ══════════════════════════════════════════════
# TTS — Text-to-Speech text preparation
# ══════════════════════════════════════════════

@app.get("/api/documents/{doc_id}/tts-text")
async def get_tts_text(doc_id: str, authorization: Optional[str] = Header(None)):
    """Get document text prepared for TTS reading."""
    extracted_text = ""
    doc = get_document_payload(doc_id)
    if doc:
        extracted_text = doc.get("extracted_text", "") or ""

    tts = prepare_tts_text(extracted_text)
    return {
        "text": tts["text"],
        "char_count": tts["char_count"],
        "word_count": tts["word_count"],
        "estimated_duration_seconds": tts["estimated_duration_seconds"],
    }


# ══════════════════════════════════════════════
# YOUTUBE SEARCH — Keyword-based YouTube search URLs (no external API)
# ══════════════════════════════════════════════

@app.get("/api/youtube-search")
async def youtube_search(
    q: str = Query(..., min_length=2),
    max_results: int = Query(5, ge=1, le=10),
):
    """Return YouTube search URLs generated from keywords (no YouTube API required)."""
    query = (q or "").strip()
    if not query:
        raise HTTPException(status_code=400, detail="Query is required")

    try:
        tokens = re.findall(r"[A-Za-z0-9][A-Za-z0-9-]{2,}", query.lower())
        keywords = [t for t in tokens if t not in COMMON_STOP_WORDS]
        if not keywords:
            keywords = query.split()

        base_terms = keywords[:4] if keywords else [query]
        primary = " ".join(base_terms).strip() or query
        candidates = [
            primary,
            f"{primary} tutorial",
            f"{primary} explained",
            f"{primary} lecture",
            *(f"{word} beginner guide" for word in base_terms[:2]),
        ]

        unique_queries = []
        seen = set()
        for candidate in candidates:
            normalized = re.sub(r"\s+", " ", candidate).strip()
            if not normalized:
                continue
            lowered = normalized.lower()
            if lowered in seen:
                continue
            seen.add(lowered)
            unique_queries.append(normalized)
            if len(unique_queries) >= max_results:
                break

        results = [
            {
                "query": item,
                "url": f"https://www.youtube.com/results?search_query={quote_plus(item)}",
            }
            for item in unique_queries
        ]

        return {
            "results": results,
            "mode": YOUTUBE_SEARCH_MODE,
            "note": "Generated search queries only; no external video API calls.",
        }
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("[YouTube] Unexpected search error: %s", exc)
        raise HTTPException(status_code=500, detail=f"YouTube search failed: {exc}")


@app.get("/api/youtube-videos")
async def youtube_videos(
    q: str = Query(..., min_length=2),
    max_results: int = Query(8, ge=1, le=20),
):
    """Return related YouTube videos with thumbnails and embed URLs for in-app preview."""
    query = (q or "").strip()
    if not query:
        raise HTTPException(status_code=400, detail="Query is required")

    try:
        videos = fetch_youtube_video_results(query, max_results=max_results)
        return {
            "query": query,
            "mode": "youtube-html-scrape",
            "results": videos,
            "note": "Video metadata parsed from YouTube search results page.",
        }
    except requests.RequestException as exc:
        logger.warning("[YouTube] Network error while fetching videos: %s", exc)
        raise HTTPException(status_code=502, detail=f"Failed to fetch YouTube videos: {exc}")
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("[YouTube] Unexpected videos error: %s", exc)
        raise HTTPException(status_code=500, detail=f"YouTube videos failed: {exc}")


# ══════════════════════════════════════════════
# Legacy PDF upload endpoint (keep for compatibility)
# ══════════════════════════════════════════════

@app.post("/upload-pdf/")
async def upload_pdf(file: UploadFile = File(...)):
    """Legacy endpoint: Upload and extract text from PDF."""
    if not file.filename.endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed.")
    try:
        contents = await file.read()
        text = extract_text_from_pdf(contents)
        return {"text": text}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error reading PDF: {str(e)}")


# ══════════════════════════════════════════════
# Health Check
# ══════════════════════════════════════════════

@app.get("/api/config/status")
async def config_status():
    """Expose non-secret runtime config flags for frontend debugging."""
    bucket_status = verify_supabase_bucket(SUPABASE_BUCKET) if supabase_client else {
        "ok": False,
        "reason": "Supabase client not configured",
    }
    return {
        "gemini_api_key_loaded": bool(GEMINI_API_KEY),
        "gemini_models": GEMINI_MODEL_CANDIDATES,
        "youtube_search_mode": YOUTUBE_SEARCH_MODE,
        "youtube_external_api": False,
        "supabase_url_loaded": bool(SUPABASE_URL),
        "supabase_anon_key_loaded": bool(SUPABASE_ANON_KEY),
        "supabase_service_role_key_loaded": bool(SUPABASE_SERVICE_KEY),
        "supabase_client_ready": bool(supabase_client),
        "storage_bucket": SUPABASE_BUCKET,
        "storage_bucket_status": bucket_status,
    }


@app.get("/health")
async def health_status():
    bucket_status = verify_supabase_bucket(SUPABASE_BUCKET) if supabase_client else {"ok": False}
    return {
        "status": "ok",
        "service": "NoteFlow AI API",
        "version": "2.0.0",
        "gemini": bool(GEMINI_API_KEY),
        "youtube_mode": YOUTUBE_SEARCH_MODE,
        "supabase": bool(supabase_client),
        "bucket": SUPABASE_BUCKET,
        "bucket_ok": bool(bucket_status.get("ok")),
    }


@app.get("/")
async def health():
    return {
        "status": "ok",
        "service": "NoteFlow AI API",
        "version": "2.0.0",
        "gemini": bool(GEMINI_API_KEY),
        "youtube_mode": YOUTUBE_SEARCH_MODE,
        "supabase": bool(supabase_client),
        "config_status": "/api/config/status",
        "health": "/health",
    }
