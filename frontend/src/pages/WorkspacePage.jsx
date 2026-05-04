import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import BrandLogo, { BrandMark } from '../components/brand/BrandLogo';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import api from '../lib/api';
import {
  Upload, FileText, Image, Video, X, Send, Globe, HardDrive, ClipboardCopy,
  Bot, Loader2, Sparkles, Trash2, CheckCircle2,
  BookOpen, ListChecks, Clock, HelpCircle, ChevronDown,
  FileType, Headphones, Play, Pause, Volume2,
  File as FileIcon, Music, AlertTriangle, Link2
} from 'lucide-react';

const API_BASE_URL = process.env.REACT_APP_API_URL || process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000';
const resolveSourceUrl = (fileUrl) => {
  if (!fileUrl) return '';
  if (/^https?:\/\//i.test(fileUrl)) return fileUrl;
  return `${API_BASE_URL}${fileUrl.startsWith('/') ? '' : '/'}${fileUrl}`;
};

const VIDEO_QUERY_STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'have', 'into', 'your',
  'about', 'there', 'their', 'what', 'when', 'where', 'which', 'while', 'would',
  'could', 'should', 'network', 'module', 'design', 'issues', 'summary', 'key',
]);

/* ═══════ Markdown Renderer ═══════ */
function ChatMarkdown({ content }) {
  if (!content) return null;
  const lines = content.split('\n');
  const elements = [];
  let listBuffer = [];
  let listType = null;

  const flush = () => {
    if (listBuffer.length > 0) {
      elements.push(
        <ul key={`l-${elements.length}`} className={`chat-md-list ${listType === 'numbered' ? 'chat-md-ol' : ''}`}>
          {listBuffer.map((item, i) => <li key={i} className="chat-md-li"><span dangerouslySetInnerHTML={{ __html: fmt(item) }} /></li>)}
        </ul>
      );
      listBuffer = []; listType = null;
    }
  };
  const fmt = (t) => t
    .replace(/\*\*(.+?)\*\*/g, '<strong class="chat-md-bold">$1</strong>')
    .replace(/\*(.+?)\*/g, '<em class="chat-md-italic">$1</em>')
    .replace(/`(.+?)`/g, '<code class="chat-md-code">$1</code>');

  lines.forEach((line, i) => {
    const t = line.trim();
    if (t.startsWith('### '))      { flush(); elements.push(<h4 key={i} className="chat-md-h3" dangerouslySetInnerHTML={{ __html: fmt(t.slice(4)) }} />); }
    else if (t.startsWith('## '))  { flush(); elements.push(<h3 key={i} className="chat-md-h2" dangerouslySetInnerHTML={{ __html: fmt(t.slice(3)) }} />); }
    else if (t.startsWith('# '))   { flush(); elements.push(<h2 key={i} className="chat-md-h1" dangerouslySetInnerHTML={{ __html: fmt(t.slice(2)) }} />); }
    else if (/^[-*•]\s/.test(t))   { if (listType !== 'bullet') { flush(); listType = 'bullet'; } listBuffer.push(t.replace(/^[-*•]\s+/, '')); }
    else if (/^\d+[.)]\s/.test(t)) { if (listType !== 'numbered') { flush(); listType = 'numbered'; } listBuffer.push(t.replace(/^\d+[.)]\s+/, '')); }
    else if (/^(-{3,}|_{3,}|\*{3,})$/.test(t)) { flush(); elements.push(<hr key={i} className="chat-md-hr" />); }
    else if (t === '') { flush(); }
    else { flush(); elements.push(<p key={i} className="chat-md-p" dangerouslySetInnerHTML={{ __html: fmt(t) }} />); }
  });
  flush();
  return <div className="chat-md-content">{elements}</div>;
}

/* ═══════ Source File Card ═══════ */
function SourceFileCard({ doc, selected, onClick, onDelete }) {
  const icons = {
    pdf: <FileText size={18} className="text-red-400" />,
    image: <Image size={18} className="text-blue-400" />,
    video: <Video size={18} className="text-purple-400" />,
    audio: <Music size={18} className="text-emerald-400" />,
    text: <FileIcon size={18} className="text-gray-400" />,
    website: <Globe size={18} className="text-indigo-400" />,
  };
  const sz = (b) => !b ? '' : b < 1024 ? `${b} B` : b < 1048576 ? `${(b/1024).toFixed(1)} KB` : `${(b/1048576).toFixed(1)} MB`;

  return (
    <div onClick={onClick}
      className={`group flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all duration-200
        ${selected ? 'bg-white shadow-md ring-1 ring-primary/20' : 'hover:bg-white/60 hover:shadow-sm'}`}>
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${selected ? 'bg-primary/10' : 'bg-surface-container-low'}`}>
        {icons[doc.file_type] || icons.text}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-on-surface truncate leading-tight">{doc.file_name}</p>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-[11px] text-outline">{sz(doc.file_size_bytes)}</span>
          {doc.status === 'processing'
            ? <span className="flex items-center gap-1 text-[11px] text-amber-500"><Loader2 size={10} className="animate-spin" /> Processing...</span>
            : doc.analysis_status === 'pending'
              ? <span className="flex items-center gap-1 text-[11px] text-amber-500"><Loader2 size={10} className="animate-spin" /> Analysis pending</span>
              : <span className="flex items-center gap-1 text-[11px] text-emerald-500"><CheckCircle2 size={10} /> Ready</span>}
        </div>
      </div>
      <button onClick={(e) => { e.stopPropagation(); onDelete(doc.id); }}
        className="p-1.5 rounded-lg text-outline opacity-0 group-hover:opacity-100 hover:text-red-400 hover:bg-red-50 transition-all cursor-pointer">
        <Trash2 size={14} />
      </button>
    </div>
  );
}

/* ═══════ Modal Wrapper ═══════ */
function Modal({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 animate-scale-in" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-black/[0.06]">
          <h3 className="font-display font-bold text-base">{title}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-surface-container-highest text-outline cursor-pointer"><X size={18} /></button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

/* ═══════════════ MAIN WORKSPACE ═══════════════ */
export default function WorkspacePage() {
  const { id: sectionId } = useParams();
  const { user } = useAuth();
  const chatEndRef = useRef(null);
  const chatInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const videoScrollRef = useRef(null);

  // Core state
  const [section, setSection] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(true);
  const [chatLoading, setChatLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [tempTitle, setTempTitle] = useState('');
  const [combinedText, setCombinedText] = useState('');
  const [showToolMenu, setShowToolMenu] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [pipelineStage, setPipelineStage] = useState('idle');

  // Modals
  const [showWebsiteModal, setShowWebsiteModal] = useState(false);
  const [showCopiedTextModal, setShowCopiedTextModal] = useState(false);
  const [showDriveModal, setShowDriveModal] = useState(false);
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [websiteLoading, setWebsiteLoading] = useState(false);
  const [websiteError, setWebsiteError] = useState('');
  const [copiedText, setCopiedText] = useState('');
  const [copiedTitle, setCopiedTitle] = useState('');
  const [copiedLoading, setCopiedLoading] = useState(false);

  // Right panel
  const [rightTab, setRightTab] = useState('pdf');
  const [videoSearchInput, setVideoSearchInput] = useState('');
  const [youtubeSearchSuggestions, setYoutubeSearchSuggestions] = useState([]);
  const [youtubeVideos, setYoutubeVideos] = useState([]);
  const [selectedYoutubeVideo, setSelectedYoutubeVideo] = useState(null);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoError, setVideoError] = useState('');

  // Audio / TTS
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const [ttsText, setTtsText] = useState('');
  const [ttsDuration, setTtsDuration] = useState(0);
  const [audioProgress, setAudioProgress] = useState(0);
  const speechRef = useRef(null);
  const progressIntervalRef = useRef(null);

  const aiTools = [
    { id: 'summarize', icon: BookOpen, label: 'Summarize', endpoint: '/api/summarize', resultKey: 'summary' },
    { id: 'study-guide', icon: ListChecks, label: 'Study Guide', endpoint: '/api/study-guide', resultKey: 'study_guide' },
    { id: 'timeline', icon: Clock, label: 'Timeline', endpoint: '/api/timeline', resultKey: 'timeline' },
    { id: 'faq', icon: HelpCircle, label: 'FAQ', endpoint: '/api/faq', resultKey: 'faq' },
  ];

  const pipelineStageLabel = {
    idle: 'Idle',
    uploading: 'Uploading file...',
    analyzing: 'Generating summary...',
    tts: 'Preparing audio...',
    videos: 'Finding related videos...',
    done: 'Complete',
  };

  useEffect(() => {
    api.get('/api/config/status')
      .then((res) => {
        console.log('[Config] Backend runtime config:', res.data);
      })
      .catch((err) => {
        console.warn('[Config] Could not fetch backend config status:', err?.response?.data || err.message);
      });
  }, []);

  // ── History logger ──
  const logHistory = useCallback(async (action, metadata = {}) => {
    if (!user) return;
    try {
      await supabase.from('history').insert({ user_id: user.id, section_id: sectionId, action, metadata });
    } catch (err) { console.error('History log error:', err); }
  }, [user, sectionId]);

  // ── Data fetching ──
  useEffect(() => { fetchAll(); return () => stopTTS(); }, [sectionId]);
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);
  useEffect(() => {
    setCombinedText(documents.map(d => d.extracted_text || '').filter(Boolean).join('\n\n---\n\n'));
  }, [documents]);

  useEffect(() => {
    if (!selectedDoc) return;
    const updated = documents.find((d) => d.id === selectedDoc.id);
    if (updated && updated !== selectedDoc) {
      setSelectedDoc(updated);
    }
  }, [documents, selectedDoc]);

  useEffect(() => {
    if (!selectedDoc && documents.length > 0) {
      setSelectedDoc(documents[0]);
    }
  }, [documents, selectedDoc]);

  const fetchAll = async () => {
    // Fetch section from Supabase (where sections are created)
    try {
      const { data: sec, error: secErr } = await supabase
        .from('sections')
        .select('*')
        .eq('id', sectionId)
        .single();
      if (secErr) throw secErr;
      console.log('[Workspace] Fetched section from Supabase:', sec);
      setSection(sec);
      setTempTitle(sec.title || '');
    } catch (err) {
      console.warn('[Workspace] Supabase section fetch failed, trying backend:', err);
      try {
        const r = await api.get(`/api/sections/${sectionId}`);
        setSection(r.data);
        setTempTitle(r.data.title || '');
      } catch {
        setSection({ id: sectionId, title: null });
        setTempTitle('');
      }
    }
    // Documents and messages from backend (backend manages AI pipeline)
    try { const r = await api.get(`/api/sections/${sectionId}/documents`); setDocuments(r.data); } catch { setDocuments([]); }
    try { const r = await api.get(`/api/sections/${sectionId}/messages`); setMessages(r.data); } catch { setMessages([]); }
    setLoading(false);
    logHistory('opened_section');
  };

  const updateTitle = async () => {
    if (tempTitle.trim() && tempTitle !== section?.title) {
      try {
        // Update in Supabase
        const { error: err } = await supabase
          .from('sections')
          .update({ title: tempTitle.trim(), updated_at: new Date().toISOString() })
          .eq('id', sectionId);
        if (err) throw err;
        setSection(s => ({ ...s, title: tempTitle.trim() }));
        console.log('[Workspace] Title updated to:', tempTitle.trim());
        // Also try backend sync (may fail if backend doesn't track this section)
        try { await api.patch(`/api/sections/${sectionId}`, { title: tempTitle.trim() }); } catch {}
      } catch (e) { console.error('Title update error:', e); }
    }
    setEditingTitle(false);
  };

  const upsertDocument = useCallback((docId, patch) => {
    setDocuments(prev => prev.map(d => d.id === docId ? { ...d, ...patch } : d));
    setSelectedDoc(prev => (prev?.id === docId ? { ...prev, ...patch } : prev));
  }, []);

  const appendAssistantMessage = useCallback((content) => {
    if (!content) return;
    const msg = {
      id: `analysis-${Date.now()}`,
      role: 'assistant',
      content,
      created_at: new Date().toISOString(),
    };
    setMessages(prev => [...prev, msg]);
  }, []);

  const normalizeKeywordInput = useCallback((keywordInput) => {
    if (Array.isArray(keywordInput)) {
      return keywordInput.map(k => String(k || '').trim()).filter(Boolean);
    }
    return String(keywordInput || '')
      .split(',')
      .map(k => k.trim())
      .filter(Boolean);
  }, []);

  const extractKeywordsFromText = useCallback((text, maxItems = 6) => {
    const tokens = String(text || '').toLowerCase().match(/[a-z0-9][a-z0-9-]{2,}/g) || [];
    const counts = new Map();

    for (const token of tokens) {
      if (VIDEO_QUERY_STOP_WORDS.has(token)) continue;
      counts.set(token, (counts.get(token) || 0) + 1);
    }

    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, maxItems)
      .map(([word]) => word);
  }, []);

  const buildVideoSearchSuggestions = useCallback((keywordInput, summaryText = '', fileName = '') => {
    let keywords = normalizeKeywordInput(keywordInput);
    if (keywords.length === 0) {
      keywords = extractKeywordsFromText(`${summaryText} ${fileName}`);
    }

    const baseTerms = keywords.slice(0, 4);
    const primaryQuery = baseTerms.join(' ').trim() || 'study topic explained';
    const candidates = [
      primaryQuery,
      `${primaryQuery} tutorial`,
      `${primaryQuery} explained`,
      `${primaryQuery} lecture`,
      ...(baseTerms.slice(0, 2).map(term => `${term} beginner guide`)),
    ];

    const uniqueQueries = [...new Set(candidates.map(q => q.trim()).filter(Boolean))].slice(0, 6);
    return uniqueQueries.map((query, index) => ({
      id: `yt-query-${index}`,
      query,
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
    }));
  }, [extractKeywordsFromText, normalizeKeywordInput]);

  const openYoutubeSearch = useCallback((query) => {
    const cleanQuery = String(query || '').trim();
    if (!cleanQuery) return;

    if (/^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(cleanQuery)) {
      window.open(cleanQuery, '_blank', 'noopener,noreferrer');
      return;
    }

    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(cleanQuery)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }, []);

  const fetchYoutubeVideos = useCallback(async (query) => {
    const cleanQuery = String(query || '').trim();
    if (!cleanQuery) {
      setYoutubeVideos([]);
      setSelectedYoutubeVideo(null);
      return [];
    }

    setVideoLoading(true);
    setVideoError('');
    try {
      const res = await api.get('/api/youtube-videos', {
        params: { q: cleanQuery, max_results: 8 },
      });
      const results = Array.isArray(res?.data?.results) ? res.data.results : [];
      setYoutubeVideos(results);
      setSelectedYoutubeVideo(results[0] || null);
      return results;
    } catch (err) {
      const detail = err?.response?.data?.detail;
      const message = detail || err?.message || 'Failed to load related videos';
      console.error('[Video] Fetch error:', err?.response?.data || err);
      setVideoError(message);
      setYoutubeVideos([]);
      setSelectedYoutubeVideo(null);
      return [];
    } finally {
      setVideoLoading(false);
    }
  }, []);

  const fetchYoutubeSuggestions = useCallback(async (keywordInput, summaryText = '', fileName = '') => {
    const suggestions = buildVideoSearchSuggestions(keywordInput, summaryText, fileName);
    setYoutubeSearchSuggestions(suggestions);
    setVideoSearchInput(suggestions[0]?.query || '');

    if (suggestions.length > 0) {
      await fetchYoutubeVideos(suggestions[0].query);
    } else {
      setYoutubeVideos([]);
      setSelectedYoutubeVideo(null);
    }

    if (suggestions.length > 0) {
      setRightTab('video');
    }
    return suggestions;
  }, [buildVideoSearchSuggestions, fetchYoutubeVideos]);

  const handleNewDocument = useCallback((newDoc) => {
    setDocuments(prev => [newDoc, ...prev]);
    setSelectedDoc(newDoc);
    setRightTab('pdf');
  }, []);

  const runDocumentPipeline = useCallback(async (doc) => {
    let stage = 'analyzing';
    try {
      setPipelineStage(stage);
      console.log(`[Pipeline] Stage=${stage} doc=${doc.id}`);

      const analyzeRes = await api.post('/api/analyze', {
        document_id: doc.id,
        section_id: sectionId,
        file_name: doc.file_name,
        extracted_text: doc.extracted_text || '',
      });

      const analyzeData = analyzeRes?.data || {};
      const keywords = Array.isArray(analyzeData.keywords) ? analyzeData.keywords.filter(Boolean) : [];
      const keywordText = keywords.join(', ');
      const analysisMarkdown = analyzeData.analysis_markdown || '';

      upsertDocument(doc.id, {
        analysis_status: 'ready',
        analysis: {
          content: analysisMarkdown,
          keywords: keywordText,
          summary: analyzeData.summary || '',
          key_points: analyzeData.key_points || [],
        },
      });

      appendAssistantMessage(analysisMarkdown);

      stage = 'tts';
      setPipelineStage(stage);
      console.log(`[Pipeline] Stage=${stage} doc=${doc.id}`);

      const ttsRes = await api.post('/api/tts/prepare', {
        document_id: doc.id,
        text: analysisMarkdown || analyzeData.summary || '',
      });

      setTtsText(ttsRes?.data?.text || '');
      setTtsDuration(Math.round(ttsRes?.data?.estimated_duration_seconds || 0));
      setAudioProgress(0);
      setIsPlaying(false);

      stage = 'videos';
      setPipelineStage(stage);
      console.log(`[Pipeline] Stage=${stage} doc=${doc.id}`);

      await fetchYoutubeSuggestions(
        keywords,
        analyzeData.summary || analysisMarkdown,
        doc.file_name,
      );

      setPipelineStage('done');
      await logHistory('pipeline_completed', {
        document_id: doc.id,
        section_id: sectionId,
      });
    } catch (err) {
      const detail = err?.response?.data?.detail;
      const message = detail || err?.message || 'Unknown pipeline error';
      console.error(`[Pipeline] Failed at stage=${stage}:`, err?.response?.data || err);
      upsertDocument(doc.id, { analysis_status: 'pending' });
      setUploadError(`Pipeline failed during ${stage}: ${message}`);
      throw err;
    }
  }, [appendAssistantMessage, fetchYoutubeSuggestions, logHistory, sectionId, upsertDocument]);

  // ════════════ UPLOAD FILES ════════════
  const processUpload = useCallback(async (file) => {
    if (!file) return;
    let uploadedDoc = null;
    setUploading(true);
    setUploadError('');
    setPipelineStage('uploading');
    console.log(`[Upload] Starting: ${file.name} (${file.size} bytes)`);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post(`/api/sections/${sectionId}/documents`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });

      if (!res?.data?.id || !res?.data?.file_name) {
        throw new Error('Invalid upload response from server (missing document metadata).');
      }

      console.log('[Upload] Success:', res.data.file_name);
      uploadedDoc = res.data;
      handleNewDocument(uploadedDoc);
      await runDocumentPipeline(uploadedDoc);
      await logHistory('uploaded_document', {
        document_id: uploadedDoc.id,
        title: uploadedDoc.file_name,
      });
    } catch (err) {
      if (!uploadedDoc) {
        const status = err?.response?.status;
        const detail = err?.response?.data?.detail;
        const message = detail || err?.message || 'Upload failed due to unknown error';
        console.error('[Upload] Failed:', {
          status,
          detail: err?.response?.data,
          message,
        });
        setUploadError(status ? `Upload failed (${status}): ${message}` : `Upload failed: ${message}`);
      }
    } finally {
      setUploading(false);
      setPipelineStage('idle');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [sectionId, handleNewDocument, logHistory, runDocumentPipeline]);

  // ════════════ WEBSITE SCRAPING ════════════
  const handleAddWebsite = async () => {
    if (!websiteUrl.trim()) return;
    setWebsiteLoading(true); setWebsiteError('');
    console.log(`[Website] Fetching: ${websiteUrl}`);
    try {
      const res = await api.post('/api/fetch-website', {
        url: websiteUrl,
        section_id: sectionId,
      });

      if (!res?.data?.id || !res?.data?.file_type) {
        throw new Error('Invalid website response from server (missing source metadata).');
      }

      console.log('[Website] Success:', {
        file_name: res.data.file_name,
        file_type: res.data.file_type,
      });

      handleNewDocument(res.data);

      if (res.data.analysis?.content) {
        appendAssistantMessage(res.data.analysis.content);
      }
      try {
        await fetchYoutubeSuggestions(
          res.data.analysis?.keywords,
          res.data.analysis?.summary || res.data.analysis?.content || res.data.extracted_text || '',
          res.data.file_name,
        );
      } catch (videoErr) {
        console.error('[Website] Related videos fetch error:', videoErr);
      }

      if (res.data.file_type === 'video') {
        setVideoSearchInput(res.data.file_name || 'youtube topic');
        setRightTab('video');
      }

      await logHistory('added_website', {
        document_id: res.data.id,
        title: res.data.file_name,
        url: websiteUrl,
      });

      setWebsiteUrl('');
      setShowWebsiteModal(false);
    } catch (err) {
      const status = err?.response?.status;
      const detail = err?.response?.data?.detail;
      const msg = detail || err?.message || 'Failed to fetch website';
      console.error('[Website] Error:', {
        status,
        detail: err?.response?.data,
        message: msg,
      });
      setWebsiteError(status ? `Website fetch failed (${status}): ${msg}` : `Website fetch failed: ${msg}`);
    } finally { setWebsiteLoading(false); }
  };

  // ════════════ COPIED TEXT ════════════
  const handleAddCopiedText = async () => {
    if (!copiedText.trim()) return;
    setCopiedLoading(true);
    console.log(`[CopiedText] Saving: ${copiedText.length} chars`);
    try {
      const res = await api.post(`/api/sections/${sectionId}/copied-text`, {
        text: copiedText, title: copiedTitle || 'Pasted Text', section_id: sectionId,
      });
      console.log('[CopiedText] Success:', res.data.file_name);
      handleNewDocument(res.data);
      if (res.data.analysis?.content) {
        appendAssistantMessage(res.data.analysis.content);
      }
      try {
        await fetchYoutubeSuggestions(
          res.data.analysis?.keywords,
          res.data.analysis?.summary || res.data.analysis?.content || copiedText,
          res.data.file_name,
        );
      } catch (videoErr) {
        console.error('[CopiedText] Related videos fetch error:', videoErr);
      }
      await logHistory('added_text', {
        document_id: res.data.id,
        title: res.data.file_name,
      });
      setCopiedText(''); setCopiedTitle('');
      setShowCopiedTextModal(false);
    } catch (err) {
      console.error('[CopiedText] Error:', err);
    } finally { setCopiedLoading(false); }
  };

  // ════════════ DELETE DOCUMENT ════════════
  const deleteDocument = async (docId) => {
    console.log(`[Delete] Document: ${docId}`);
    try { await api.delete(`/api/documents/${docId}`); } catch (e) { console.error('[Delete] Error:', e); }
    setDocuments(prev => prev.filter(d => d.id !== docId));
    if (selectedDoc?.id === docId) setSelectedDoc(null);
  };

  // ════════════ VIDEO SEARCH REDIRECT ════════════
  const handleVideoSearchSubmit = async () => {
    const fallbackQuery = selectedDoc?.analysis?.keywords || selectedDoc?.file_name || 'study topic explained';
    const query = videoSearchInput.trim() || fallbackQuery;
    if (!query) return;
    console.log(`[Video] Fetching related videos for: ${query}`);
    await fetchYoutubeVideos(query);
  };

  const openSuggestedSearch = async (item) => {
    if (!item?.query) return;
    setVideoSearchInput(item.query);
    await fetchYoutubeVideos(item.query);
  };

  const formatMessageTime = (iso) => {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  // ════════════ TTS (Web Speech API) ════════════
  const loadTTS = useCallback(async () => {
    if (!selectedDoc) return;
    setAudioLoading(true);
    console.log(`[TTS] Loading for doc: ${selectedDoc.id}`);
    try {
      const preferredText = selectedDoc.analysis?.summary || selectedDoc.analysis?.content || '';
      const res = await api.post('/api/tts/prepare', {
        document_id: selectedDoc.id,
        text: preferredText,
      });
      setTtsText(res.data.text);
      setTtsDuration(Math.round(res.data.estimated_duration_seconds));
      console.log(`[TTS] Ready: ${res.data.char_count} chars, ~${Math.round(res.data.estimated_duration_seconds)}s`);
    } catch (err) {
      console.error('[TTS] Error loading:', err);
      setTtsText('');
    } finally { setAudioLoading(false); }
  }, [selectedDoc]);

  // Load TTS when switching to audio tab with a doc selected
  useEffect(() => {
    if (rightTab === 'audio' && selectedDoc && !ttsText) { loadTTS(); }
  }, [rightTab, selectedDoc, ttsText, loadTTS]);

  const startTTS = () => {
    if (!ttsText || !window.speechSynthesis) {
      console.error('[TTS] No text or speechSynthesis unavailable');
      return;
    }
    stopTTS(); // Stop any ongoing

    const utterance = new SpeechSynthesisUtterance(ttsText);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.lang = 'en-US';

    // Pick a good voice
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find(v => v.name.includes('Google') || v.name.includes('Microsoft') || v.name.includes('Samantha'));
    if (preferred) utterance.voice = preferred;

    utterance.onstart = () => {
      console.log('[TTS] Started speaking');
      setIsPlaying(true);
      setAudioProgress(0);
      const totalMs = ttsDuration * 1000 || 60000;
      const interval = 100;
      let elapsed = 0;
      progressIntervalRef.current = setInterval(() => {
        elapsed += interval;
        setAudioProgress(Math.min((elapsed / totalMs) * 100, 99));
      }, interval);
    };

    utterance.onend = () => {
      console.log('[TTS] Finished');
      setIsPlaying(false);
      setAudioProgress(100);
      clearInterval(progressIntervalRef.current);
    };

    utterance.onerror = (e) => {
      console.error('[TTS] Error:', e.error);
      setIsPlaying(false);
      clearInterval(progressIntervalRef.current);
    };

    speechRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  const stopTTS = () => {
    window.speechSynthesis?.cancel();
    setIsPlaying(false);
    clearInterval(progressIntervalRef.current);
  };

  const toggleTTS = () => {
    if (isPlaying) {
      stopTTS();
    } else {
      if (ttsText) { startTTS(); }
      else if (selectedDoc) { loadTTS().then(() => startTTS()); }
    }
  };

  // ════════════ CHAT ════════════
  const handleChat = async (customQ) => {
    const q = customQ || question;
    const cleanedQuestion = q.trim();
    if (!cleanedQuestion) return;

    setMessages(prev => [...prev, { id: Date.now().toString(), role: 'user', content: cleanedQuestion, created_at: new Date().toISOString() }]);
    setQuestion('');
    if (chatInputRef.current) {
      chatInputRef.current.style.height = '48px';
    }
    setChatLoading(true);
    console.log(`[Chat] Sending: "${cleanedQuestion.slice(0, 80)}..."`);
    try {
      await api.post(`/api/sections/${sectionId}/messages`, { section_id: sectionId, role: 'user', content: cleanedQuestion });
      const res = await api.post('/chat/', { question: cleanedQuestion, context: combinedText || 'No document context provided.' });
      const botMsg = { id: (Date.now()+1).toString(), role: 'assistant', content: res.data.response, created_at: new Date().toISOString() };
      setMessages(prev => [...prev, botMsg]);
      await api.post(`/api/sections/${sectionId}/messages`, { section_id: sectionId, role: 'assistant', content: res.data.response });
      console.log('[Chat] Response received');
    } catch (err) {
      console.error('[Chat] Error:', err);
      setMessages(prev => [...prev, { id: (Date.now()+1).toString(), role: 'assistant', content: '⚠️ Error connecting to AI. Ensure backend is running on port 8000.', created_at: new Date().toISOString() }]);
    } finally { setChatLoading(false); }
  };

  const runAITool = async (tool) => {
    if (!combinedText) return;
    setShowToolMenu(false); setChatLoading(true);
    console.log(`[AITool] Running: ${tool.label}`);
    try {
      const res = await api.post(tool.endpoint, { text: combinedText });
      const assistantContent = `# ${tool.label}\n\n${res.data[tool.resultKey]}`;
      setMessages(prev => [...prev, { id: Date.now().toString(), role: 'assistant', content: assistantContent, created_at: new Date().toISOString() }]);
      await api.post(`/api/sections/${sectionId}/messages`, {
        section_id: sectionId,
        role: 'assistant',
        content: assistantContent,
      });
    } catch (err) {
      console.error(`[AITool] ${tool.label} error:`, err);
      setMessages(prev => [...prev, { id: Date.now().toString(), role: 'assistant', content: `❌ Failed to generate ${tool.label}.`, created_at: new Date().toISOString() }]);
    } finally { setChatLoading(false); }
  };

  // Drag & Drop
  const handleDragOver = (e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(true); };
  const handleDragLeave = (e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(false); };
  const handleDrop = (e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(false); if (e.dataTransfer.files[0]) processUpload(e.dataTransfer.files[0]); };

  const formatDuration = (s) => `${Math.floor(s/60)}:${String(Math.round(s%60)).padStart(2,'0')}`;
  const fallbackVideoQuery =
    videoSearchInput.trim()
    || youtubeSearchSuggestions[0]?.query
    || selectedDoc?.analysis?.keywords
    || selectedDoc?.file_name
    || 'study topic explained';

  if (loading) return <AppLayout><div className="flex-1 flex items-center justify-center"><Loader2 size={32} className="text-primary animate-spin" /></div></AppLayout>;

  /* ═══════════════════ RENDER ═══════════════════ */
  return (
    <AppLayout>
      {/* ── Website Modal ── */}
      <Modal open={showWebsiteModal} onClose={() => { setShowWebsiteModal(false); setWebsiteError(''); }} title="Add Website Source">
        <p className="text-sm text-on-surface-variant mb-3">Enter a URL to extract its content as a source document.</p>
        <div className="flex gap-2 mb-2">
          <div className="flex-1 relative">
            <Link2 size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-outline" />
            <input type="url" value={websiteUrl} onChange={e => setWebsiteUrl(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAddWebsite()}
              placeholder="https://example.com/article or https://youtu.be/..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-black/[0.08] text-sm outline-none focus:border-primary/30 focus:shadow-sm bg-[#f8f9fc]" autoFocus />
          </div>
        </div>
        {websiteError && <p className="text-xs text-red-500 flex items-center gap-1 mb-2"><AlertTriangle size={12} />{websiteError}</p>}
        <button onClick={handleAddWebsite} disabled={websiteLoading || !websiteUrl.trim()}
          className="w-full btn-primary !py-2.5 text-sm flex items-center justify-center gap-2 disabled:opacity-40">
          {websiteLoading ? <><Loader2 size={16} className="animate-spin" /> Fetching...</> : <><Globe size={16} /> Add Website</>}
        </button>
      </Modal>

      {/* ── Copied Text Modal ── */}
      <Modal open={showCopiedTextModal} onClose={() => setShowCopiedTextModal(false)} title="Add Copied Text">
        <input type="text" value={copiedTitle} onChange={e => setCopiedTitle(e.target.value)}
          placeholder="Title (optional)" className="w-full px-3 py-2 rounded-xl border border-black/[0.08] text-sm outline-none focus:border-primary/30 mb-2 bg-[#f8f9fc]" />
        <textarea value={copiedText} onChange={e => setCopiedText(e.target.value)}
          placeholder="Paste your text content here..." rows={8}
          className="w-full px-3 py-2 rounded-xl border border-black/[0.08] text-sm outline-none focus:border-primary/30 resize-none bg-[#f8f9fc] font-chat leading-relaxed" autoFocus />
        <p className="text-[11px] text-outline mt-1 mb-3">{copiedText.length} characters</p>
        <button onClick={handleAddCopiedText} disabled={copiedLoading || !copiedText.trim()}
          className="w-full btn-primary !py-2.5 text-sm flex items-center justify-center gap-2 disabled:opacity-40">
          {copiedLoading ? <><Loader2 size={16} className="animate-spin" /> Saving...</> : <><ClipboardCopy size={16} /> Add as Source</>}
        </button>
      </Modal>

      {/* ── Drive Modal (placeholder) ── */}
      <Modal open={showDriveModal} onClose={() => setShowDriveModal(false)} title="Google Drive">
        <div className="text-center py-6">
          <HardDrive size={40} className="text-outline/30 mx-auto mb-3" />
          <p className="text-sm font-semibold text-on-surface mb-1">Google Drive Integration</p>
          <p className="text-xs text-on-surface-variant max-w-xs mx-auto mb-4">Connect your Google Drive to import documents directly. This requires OAuth setup with Google Cloud Console.</p>
          <button onClick={() => { console.log('[Drive] OAuth flow not configured'); setShowDriveModal(false); }}
            className="btn-primary !py-2 !px-6 text-sm opacity-50 cursor-not-allowed">Coming Soon</button>
        </div>
      </Modal>

      {/* ── Top Bar ── */}
      <header className="h-14 px-6 flex items-center justify-between bg-white/80 backdrop-blur-xl border-b border-black/[0.06] z-10 flex-shrink-0">
        <div className="flex items-center gap-3 flex-1">
          <BrandMark size="xs" />
          {editingTitle
            ? <input type="text" value={tempTitle} onChange={e => setTempTitle(e.target.value)} onBlur={updateTitle} onKeyDown={e => e.key === 'Enter' && updateTitle()} className="font-display font-semibold text-lg text-on-surface bg-transparent border-b-2 border-primary outline-none py-1" autoFocus />
            : <h2 className="font-display font-semibold text-lg text-on-surface cursor-pointer hover:text-primary transition-colors" onClick={() => setEditingTitle(true)}>{section?.title || 'Untitled'}</h2>}
          {documents.length > 0 && <span className="text-xs text-outline bg-surface-container-low px-2 py-0.5 rounded-full">{documents.length} source{documents.length !== 1 ? 's' : ''}</span>}
        </div>
        <div className="relative">
          <button onClick={() => setShowToolMenu(!showToolMenu)} disabled={!combinedText} className="btn-primary !py-2 !px-4 text-sm flex items-center gap-1.5 disabled:opacity-40 cursor-pointer">
            <Sparkles size={14} /> AI Tools <ChevronDown size={14} />
          </button>
          {showToolMenu && (
            <div className="absolute right-0 top-10 w-48 bg-white rounded-xl shadow-xl border border-black/[0.06] py-1 z-30 animate-scale-in">
              {aiTools.map(tool => (
                <button key={tool.id} onClick={() => runAITool(tool)} className="flex items-center gap-2.5 w-full px-3 py-2.5 text-sm text-on-surface-variant hover:bg-surface-container-highest transition-colors cursor-pointer">
                  <tool.icon size={16} className="text-primary" />{tool.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* ═══ 3-COLUMN LAYOUT ═══ */}
      <div className="flex-1 flex overflow-hidden">

        {/* ══ LEFT: Sources ══ */}
        <div className="w-72 border-r border-black/[0.06] flex flex-col bg-[#f8f9fc] flex-shrink-0 hidden lg:flex">
          <div className="p-4 border-b border-black/[0.06]">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[11px] font-bold text-on-surface-variant tracking-[0.12em] uppercase">Sources</h3>
              <span className="text-[10px] text-outline bg-white px-1.5 py-0.5 rounded-full shadow-sm">{documents.length}</span>
            </div>
            <input ref={fileInputRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.mp4,.webm,.mp3,.wav,.txt,.md,.doc,.docx" onChange={e => processUpload(e.target.files[0])} className="hidden" />

            {/* Drag & Drop */}
            <div onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`rounded-xl border-2 border-dashed p-4 text-center cursor-pointer transition-all duration-300
                ${isDragging ? 'border-primary bg-primary/5 scale-[1.02]' : 'border-black/10 hover:border-primary/30 hover:bg-white/80'}
                ${uploading ? 'pointer-events-none opacity-60' : ''}`}>
              {uploading ? (
                <div className="flex flex-col items-center py-2"><Loader2 size={24} className="text-primary animate-spin mb-2" /><p className="text-xs font-medium text-primary">{pipelineStageLabel[pipelineStage] || 'Processing...'}</p></div>
              ) : (
                <><Upload size={22} className={`mx-auto mb-2 ${isDragging ? 'text-primary' : 'text-outline'}`} />
                  <p className="text-xs font-semibold text-on-surface mb-0.5">Upload files</p>
                  <p className="text-[10px] text-outline mb-2">or drop your files here</p>
                  <p className="text-[10px] text-outline/60">PDF, Images, Docs, Audio, Text</p></>
              )}
            </div>
            {uploadError && <p className="text-xs text-red-500 mt-2 flex items-center gap-1"><AlertTriangle size={12} />{uploadError}</p>}

            {/* 4 Action Buttons */}
            <div className="grid grid-cols-2 gap-1.5 mt-3">
              <button onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-medium text-on-surface-variant bg-white hover:bg-primary/5 hover:text-primary border border-black/[0.06] transition-all cursor-pointer shadow-sm">
                <Upload size={13} />Upload Files
              </button>
              <button onClick={() => { setShowWebsiteModal(true); setWebsiteError(''); }}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-medium text-on-surface-variant bg-white hover:bg-primary/5 hover:text-primary border border-black/[0.06] transition-all cursor-pointer shadow-sm">
                <Globe size={13} />Websites
              </button>
              <button onClick={() => setShowDriveModal(true)}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-medium text-on-surface-variant bg-white hover:bg-primary/5 hover:text-primary border border-black/[0.06] transition-all cursor-pointer shadow-sm">
                <HardDrive size={13} />Drive
              </button>
              <button onClick={() => setShowCopiedTextModal(true)}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-medium text-on-surface-variant bg-white hover:bg-primary/5 hover:text-primary border border-black/[0.06] transition-all cursor-pointer shadow-sm">
                <ClipboardCopy size={13} />Copied Text
              </button>
            </div>
          </div>

          {/* Document List */}
          <div className="flex-1 overflow-y-auto p-2.5">
            {documents.length === 0
              ? <div className="text-center py-10 px-3"><FileText size={28} className="text-outline/30 mx-auto mb-2" /><p className="text-xs text-outline">No sources yet</p></div>
              : <div className="space-y-1">{documents.map(d => <SourceFileCard key={d.id} doc={d} selected={selectedDoc?.id === d.id} onClick={() => { setSelectedDoc(d); setRightTab('pdf'); setTtsText(''); }} onDelete={deleteDocument} />)}</div>}
          </div>
        </div>

        {/* ══ CENTER: Chat ══ */}
        <div className="flex-1 flex flex-col bg-white overflow-hidden min-w-0">
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-3xl mx-auto px-5 py-6">
              {/* Welcome */}
              {messages.length === 0 && (
                <div className="flex flex-col items-center justify-center py-16 animate-fade-in">
                  <BrandLogo size="lg" name="NoteFlow AI" className="mb-5" />
                  <h1 className="chat-md-h1 text-center !mb-1.5 !mt-0">Document Studio</h1>
                  <p className="text-on-surface-variant text-center max-w-md text-sm leading-relaxed">Upload a document to get started. I'll automatically analyze it and provide a structured summary, key insights, and more.</p>
                  {documents.length === 0 && <button onClick={() => fileInputRef.current?.click()} className="btn-primary mt-6 !py-3 !px-8 flex items-center gap-2 text-sm shadow-lg"><Upload size={18} /> Upload a Document</button>}
                </div>
              )}
              {/* Messages */}
              {messages.map(msg => (
                <div key={msg.id} className={`mb-6 animate-fade-in ${msg.role === 'user' ? 'flex justify-end' : 'flex items-start gap-3.5'}`}>
                  {msg.role === 'assistant' && <div className="w-8 h-8 rounded-xl bg-signature-gradient flex items-center justify-center flex-shrink-0 mt-1 shadow-md"><Bot size={16} className="text-white" /></div>}
                  <div className={`max-w-[90%] flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`break-words ${msg.role === 'user' ? 'bg-signature-gradient text-white px-5 py-3 rounded-2xl rounded-br-md shadow-md ring-1 ring-primary/20' : 'bg-white px-5 py-4 rounded-2xl rounded-tl-md border border-black/[0.06] shadow-sm'}`}>
                      {msg.role === 'assistant'
                        ? <ChatMarkdown content={msg.content} />
                        : <p className="text-sm leading-relaxed font-medium whitespace-pre-wrap break-words">{msg.content}</p>}
                    </div>
                    <span className="text-[10px] text-outline/70 mt-1 px-1 select-none">{formatMessageTime(msg.created_at)}</span>
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex gap-3.5 mb-6 animate-fade-in">
                  <div className="w-8 h-8 rounded-xl bg-signature-gradient flex items-center justify-center flex-shrink-0 mt-1 shadow-md"><Bot size={16} className="text-white" /></div>
                  <div className="bg-[#f7f8fc] rounded-2xl rounded-tl-md px-5 py-4">
                    <div className="flex gap-1.5 items-center">
                      <div className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" />
                      <div className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <div className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                      <span className="text-xs text-on-surface-variant ml-2 font-chat">Thinking...</span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
          </div>

          {/* Chat Input */}
          <div className="border-t border-black/[0.04] bg-white px-4 py-3">
            <form onSubmit={e => { e.preventDefault(); handleChat(); }} className="max-w-3xl mx-auto">
              <div className="relative flex items-end bg-[#f7f8fc] rounded-2xl border border-black/[0.06] shadow-sm hover:shadow-md focus-within:shadow-md focus-within:border-primary/30 transition-all">
                <textarea
                  ref={chatInputRef}
                  rows={1}
                  maxLength={3000}
                  value={question}
                  onChange={(e) => {
                    setQuestion(e.target.value);
                    e.target.style.height = '0px';
                    e.target.style.height = `${Math.min(Math.max(e.target.scrollHeight, 48), 160)}px`;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleChat();
                    }
                  }}
                  placeholder={documents.length > 0 ? "Ask about your documents or any topic..." : "Ask anything. Uploading a document gives more grounded answers."}
                  className="flex-1 bg-transparent border-none outline-none px-5 py-3 text-sm text-on-surface placeholder:text-on-surface-variant/50 font-chat resize-none min-h-[48px] max-h-40 leading-relaxed"
                  disabled={chatLoading}
                />
                <button type="submit" disabled={chatLoading || !question.trim()}
                  className="mr-2.5 mb-2 w-10 h-10 flex items-center justify-center rounded-xl bg-signature-gradient text-white hover:opacity-90 transition-all disabled:opacity-25 cursor-pointer flex-shrink-0 shadow-sm hover:scale-[1.02] active:scale-[0.98]">
                  {chatLoading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                </button>
              </div>
              <div className="mt-1.5 flex items-center justify-between px-1 text-[10px] text-outline/60 select-none">
                <span>Enter to send, Shift+Enter for newline.</span>
                <span>{question.length}/3000</span>
              </div>
            </form>
          </div>
        </div>

        {/* ══ RIGHT: Session Tools ══ */}
        <div className="w-[380px] border-l border-black/[0.06] flex flex-col bg-[#fafbfd] flex-shrink-0 hidden md:flex">
          {/* Tabs */}
          <div className="p-3 border-b border-black/[0.06]">
            <div className="flex gap-1 bg-[#f0f1f5] rounded-xl p-1">
              {[
                { id: 'pdf', icon: FileType, label: 'View PDF' },
                { id: 'audio', icon: Headphones, label: 'Audio Overview' },
                { id: 'video', icon: Play, label: 'Video' },
              ].map(tab => (
                <button key={tab.id} onClick={() => setRightTab(tab.id)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-[11px] font-bold tracking-wide transition-all duration-200 cursor-pointer
                    ${rightTab === tab.id ? 'bg-white text-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'}`}>
                  <tab.icon size={14} />{tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-hidden flex flex-col">
            {/* VIEW PDF */}
            {rightTab === 'pdf' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                {selectedDoc ? (
                  <div className="flex-1 relative">
                    {selectedDoc.file_type === 'pdf' && selectedDoc.file_url && <iframe src={resolveSourceUrl(selectedDoc.file_url)} title="PDF" className="w-full h-full border-none" />}
                    {selectedDoc.file_type === 'image' && <div className="flex items-center justify-center h-full p-4 bg-[#f5f6fa]"><img src={resolveSourceUrl(selectedDoc.file_url)} alt={selectedDoc.file_name} className="max-w-full max-h-full object-contain rounded-xl shadow-md" /></div>}
                    {(selectedDoc.file_type === 'text' || selectedDoc.file_type === 'website') && (
                      <div className="p-5 overflow-y-auto h-full">
                        <h3 className="chat-md-h2">{selectedDoc.file_name}</h3>
                        <p className="font-chat text-sm text-on-surface-variant leading-relaxed whitespace-pre-wrap">{selectedDoc.extracted_text || 'No content.'}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
                    <div className="w-16 h-16 rounded-2xl bg-[#f0f1f5] flex items-center justify-center mb-4"><FileText size={28} className="text-outline/40" /></div>
                    <p className="text-sm font-semibold text-on-surface mb-1">No document selected</p>
                    <p className="text-xs text-on-surface-variant">Select a source to preview</p>
                  </div>
                )}
              </div>
            )}

            {/* AUDIO OVERVIEW (Web Speech TTS) */}
            {rightTab === 'audio' && (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                <div className="relative mb-6">
                  {isPlaying && <><div className="absolute -inset-4 rounded-full border-2 border-primary/20 animate-ping" /><div className="absolute -inset-2 rounded-full border border-primary/10 animate-pulse" /></>}
                  <button onClick={toggleTTS} disabled={audioLoading || (!ttsText && !selectedDoc)}
                    className="relative z-10 w-20 h-20 rounded-full bg-signature-gradient flex items-center justify-center shadow-xl hover:scale-105 transition-transform cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
                    {audioLoading ? <Loader2 size={28} className="text-white animate-spin" /> : isPlaying ? <Pause size={28} className="text-white" /> : <Volume2 size={28} className="text-white" />}
                  </button>
                </div>

                <h3 className="font-display font-bold text-lg text-on-surface mb-1">Audio Overview</h3>
                <p className="text-sm text-on-surface-variant mb-6 max-w-xs">
                  {!selectedDoc ? 'Select a document to generate audio.'
                    : audioLoading ? 'Loading audio summary...'
                    : ttsText ? 'AI-generated audio summary ready.'
                    : 'Upload a document first.'}
                </p>

                {ttsText && (
                  <div className="w-full max-w-sm">
                    <div className="bg-white rounded-2xl p-4 shadow-sm border border-black/[0.04]">
                      <div className="flex items-center gap-3 mb-3">
                        <button onClick={toggleTTS}
                          className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white hover:bg-primary/90 transition-colors cursor-pointer flex-shrink-0 shadow-sm">
                          {isPlaying ? <Pause size={14} /> : <Play size={14} className="ml-0.5" />}
                        </button>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-on-surface truncate">Document Summary</p>
                          <p className="text-[10px] text-outline">{isPlaying ? 'Playing...' : 'Ready to play'}</p>
                        </div>
                        <span className="text-[10px] text-outline font-mono tabular-nums">{formatDuration(ttsDuration)}</span>
                      </div>
                      <div className="w-full bg-[#f0f1f5] rounded-full h-1.5 mb-3">
                        <div className="h-full bg-primary rounded-full transition-all duration-200" style={{ width: `${audioProgress}%` }} />
                      </div>
                      <div className="flex items-end justify-center gap-[2px] h-10">
                        {Array.from({ length: 48 }).map((_, i) => (
                          <div key={i} className={`w-[3px] rounded-full transition-all duration-300 ${isPlaying ? 'bg-primary' : 'bg-black/[0.08]'}`}
                            style={{ height: `${8 + Math.sin(i*0.5)*20 + (isPlaying ? Math.random()*15 : 5)}px`, opacity: isPlaying ? 0.3+Math.random()*0.7 : 0.25 }} />
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* VIDEO (YouTube preview + suggestions) */}
            {rightTab === 'video' && (
              <div ref={videoScrollRef} className="flex-1 flex flex-col p-4 overflow-y-auto">
                <h3 className="text-[11px] font-bold text-on-surface-variant tracking-[0.12em] uppercase mb-3">Related Videos</h3>

                <div className="bg-white rounded-xl border border-black/[0.06] p-3.5 mb-4 shadow-sm">
                  <p className="text-xs font-bold text-on-surface">Find related videos from your document</p>
                  <p className="text-[11px] text-on-surface-variant mt-1">Type a topic or pick a suggestion to load video cards with thumbnails and quick preview.</p>

                  <div className="flex gap-2 mt-3">
                    <input type="text" value={videoSearchInput} onChange={e => setVideoSearchInput(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleVideoSearchSubmit()}
                      placeholder="Type a topic or use generated suggestions"
                      className="flex-1 bg-white border border-black/[0.08] rounded-xl px-3 py-2.5 text-xs text-on-surface outline-none focus:border-primary/30 focus:shadow-sm transition-all" />
                    <button onClick={handleVideoSearchSubmit}
                      className="p-2.5 rounded-xl bg-primary text-white hover:bg-primary/90 transition-colors cursor-pointer shadow-sm"
                      title="Load related videos">
                      <Link2 size={14} />
                    </button>
                  </div>

                  <button onClick={() => openYoutubeSearch(selectedYoutubeVideo?.watch_url || fallbackVideoQuery)}
                    className="w-full mt-3 py-2.5 rounded-xl text-xs font-semibold bg-primary/10 text-primary hover:bg-primary/15 transition-colors cursor-pointer">
                    Open on YouTube
                  </button>
                </div>

                {videoLoading && (
                  <div className="bg-white rounded-xl border border-black/[0.06] p-4 mb-4 shadow-sm flex items-center gap-2 text-xs text-on-surface-variant">
                    <Loader2 size={14} className="animate-spin text-primary" /> Loading related videos...
                  </div>
                )}

                {videoError && (
                  <div className="bg-red-50 border border-red-200 rounded-xl p-3 mb-4 text-[11px] text-red-600">
                    {videoError}
                  </div>
                )}

                {selectedYoutubeVideo && (
                  <div className="bg-white rounded-xl border border-black/[0.06] p-3.5 mb-4 shadow-sm">
                    <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-black">
                      <iframe
                        src={`${selectedYoutubeVideo.embed_url}?rel=0&modestbranding=1`}
                        title={selectedYoutubeVideo.title}
                        className="absolute inset-0 w-full h-full border-0"
                        loading="lazy"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                      />
                    </div>
                    <p className="text-xs font-bold text-on-surface mt-3 line-clamp-2">{selectedYoutubeVideo.title}</p>
                    <div className="flex flex-wrap gap-x-2 gap-y-1 mt-1 text-[10px] text-outline">
                      {selectedYoutubeVideo.channel && <span>{selectedYoutubeVideo.channel}</span>}
                      {selectedYoutubeVideo.duration && <span>• {selectedYoutubeVideo.duration}</span>}
                      {selectedYoutubeVideo.views && <span>• {selectedYoutubeVideo.views}</span>}
                    </div>
                  </div>
                )}

                <p className="text-[11px] font-bold text-on-surface-variant tracking-[0.12em] uppercase mb-2">Suggested Searches</p>
                <div className="space-y-2">
                  {youtubeSearchSuggestions.length > 0 ? youtubeSearchSuggestions.map((item) => (
                    <button key={item.id} onClick={() => openSuggestedSearch(item)}
                      className="w-full text-left p-3 rounded-xl bg-white hover:bg-primary/[0.03] border border-black/[0.04] transition-all cursor-pointer shadow-sm hover:shadow-md">
                      <p className="text-xs font-bold text-on-surface truncate leading-tight">{item.query}</p>
                      <p className="text-[10px] text-primary mt-1">Load related videos</p>
                    </button>
                  )) : (
                    <div className="text-center py-8 px-3 rounded-xl bg-white border border-black/[0.04] shadow-sm">
                      <Video size={28} className="text-outline mx-auto mb-2" />
                      <p className="text-xs font-semibold text-on-surface mb-1">No related videos yet</p>
                      <p className="text-[11px] text-on-surface-variant mb-3">Upload and analyze a document to generate suggestions, then load video cards with thumbnails.</p>
                      <button onClick={() => openYoutubeSearch(fallbackVideoQuery)}
                        className="px-3 py-2 rounded-lg text-xs font-semibold bg-primary/10 text-primary hover:bg-primary/15 transition-colors cursor-pointer">
                        Try a YouTube Search
                      </button>
                    </div>
                  )}
                </div>

                {youtubeVideos.length > 0 && (
                  <>
                    <p className="text-[11px] font-bold text-on-surface-variant tracking-[0.12em] uppercase mt-5 mb-2">Video Results</p>
                    <div className="space-y-2">
                      {youtubeVideos.map((video) => (
                        <div key={video.id} className="bg-white rounded-xl border border-black/[0.04] p-2.5 shadow-sm flex items-center gap-2.5">
                          <button
                            onClick={() => setSelectedYoutubeVideo(video)}
                            className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
                          >
                            <img
                              src={video.thumbnail_url}
                              alt={video.title}
                              loading="lazy"
                              className="w-28 h-16 rounded-md object-cover bg-[#eef1f8] border border-black/[0.05] flex-shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-on-surface leading-tight line-clamp-2">{video.title}</p>
                              <p className="text-[10px] text-outline mt-1 truncate">
                                {[video.channel, video.duration, video.views].filter(Boolean).join(' • ')}
                              </p>
                            </div>
                          </button>
                          <button
                            onClick={() => openYoutubeSearch(video.watch_url || video.title)}
                            className="p-2 rounded-lg text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                            title="Open on YouTube"
                          >
                            <Link2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
