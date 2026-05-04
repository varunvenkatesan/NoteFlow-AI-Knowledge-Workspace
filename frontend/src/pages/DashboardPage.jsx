import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import TopBar from '../components/layout/TopBar';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import {
  Plus, MoreHorizontal, Trash2, FileText, Sparkles, Clock, Loader2,
  RotateCcw, X, AlertCircle, History as HistoryIcon, Upload, Globe,
  MessageSquare, FolderOpen, Undo2
} from 'lucide-react';

// ────────────────── Create Section Modal ──────────────────
function CreateSectionModal({ open, onClose, onCreate, creating }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onCreate(title.trim() || 'Untitled Section', description.trim());
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 animate-fade-in" onClick={onClose}>
      <div className="bg-surface-container-lowest rounded-2xl shadow-elevated w-full max-w-md mx-4 animate-scale-in" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-5 border-b border-ghost">
          <h2 className="font-display font-bold text-lg text-on-surface">New Section</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-surface-container-highest transition-colors cursor-pointer">
            <X size={18} className="text-outline" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="text-label-md text-on-surface-variant mb-1.5 block">Title</label>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g. Research Paper: AI in Education"
              className="input-fluid"
              autoFocus
            />
          </div>
          <div>
            <label className="text-label-md text-on-surface-variant mb-1.5 block">Description <span className="text-outline">(optional)</span></label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="A brief description of what this section is about..."
              className="input-fluid resize-none"
              rows={3}
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-ghost flex-1 !py-2.5 cursor-pointer">Cancel</button>
            <button type="submit" disabled={creating} className="btn-primary flex-1 !py-2.5 flex items-center justify-center gap-2 cursor-pointer">
              {creating ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              {creating ? 'Creating...' : 'Create Section'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ────────────────── History Icon Map ──────────────────
const historyIcons = {
  created_section: <Plus size={16} className="text-green-500" />,
  opened_section: <FolderOpen size={16} className="text-primary" />,
  uploaded_document: <Upload size={16} className="text-blue-500" />,
  added_website: <Globe size={16} className="text-purple-500" />,
  added_text: <MessageSquare size={16} className="text-teal-500" />,
  deleted_section: <Trash2 size={16} className="text-red-400" />,
  restored_section: <Undo2 size={16} className="text-green-500" />,
};

const historyLabels = {
  created_section: 'Created section',
  opened_section: 'Opened section',
  uploaded_document: 'Uploaded document',
  added_website: 'Added website source',
  added_text: 'Added text source',
  deleted_section: 'Moved to trash',
  restored_section: 'Restored from trash',
};

// ────────────────── Main Page ──────────────────
export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const currentView = searchParams.get('view') || 'notes';

  // Sections state
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [menuOpen, setMenuOpen] = useState(null);
  const [error, setError] = useState('');

  // Trash state
  const [trashSections, setTrashSections] = useState([]);
  const [trashLoading, setTrashLoading] = useState(false);

  // History state
  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // ──── Fetch Sections (My Notes) ────
  const fetchSections = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const { data, error: err } = await supabase
        .from('sections')
        .select('*')
        .eq('user_id', user.id)
        .is('deleted_at', null)
        .order('updated_at', { ascending: false });
      if (err) throw err;
      setSections(data || []);
    } catch (err) {
      console.error('Fetch sections error:', err);
      setError('Failed to load sections');
      setSections([]);
    }
    setLoading(false);
  }, [user]);

  // ──── Fetch Trash ────
  const fetchTrash = useCallback(async () => {
    if (!user) return;
    setTrashLoading(true);
    try {
      const { data, error: err } = await supabase
        .from('sections')
        .select('*')
        .eq('user_id', user.id)
        .not('deleted_at', 'is', null)
        .order('deleted_at', { ascending: false });
      if (err) throw err;
      setTrashSections(data || []);
    } catch (err) {
      console.error('Fetch trash error:', err);
      setTrashSections([]);
    }
    setTrashLoading(false);
  }, [user]);

  // ──── Fetch History ────
  const fetchHistory = useCallback(async () => {
    if (!user) return;
    setHistoryLoading(true);
    try {
      const { data, error: err } = await supabase
        .from('history')
        .select('*, sections(title)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);
      if (err) throw err;
      setHistoryItems(data || []);
    } catch (err) {
      console.error('Fetch history error:', err);
      setHistoryItems([]);
    }
    setHistoryLoading(false);
  }, [user]);

  // ──── Load data based on current view ────
  useEffect(() => {
    if (currentView === 'trash') fetchTrash();
    else if (currentView === 'history') fetchHistory();
    else fetchSections();
  }, [currentView, fetchSections, fetchTrash, fetchHistory]);

  // ──── Log History Helper ────
  const logHistory = async (action, sectionId = null, metadata = {}) => {
    if (!user) return;
    try {
      await supabase.from('history').insert({
        user_id: user.id,
        section_id: sectionId,
        action,
        metadata,
      });
    } catch (err) {
      console.error('History log error:', err);
    }
  };

  // ──── Create Section ────
  const createSection = async (title, description) => {
    if (!user) return;
    setCreating(true);
    try {
      const { data, error: err } = await supabase
        .from('sections')
        .insert({
          user_id: user.id,
          title: title || 'Untitled Section',
          description: description || '',
        })
        .select()
        .single();
      if (err) throw err;
      await logHistory('created_section', data.id, { title: data.title });
      setShowCreateModal(false);
      navigate(`/workspace/${data.id}`);
    } catch (err) {
      console.error('Create section error:', err);
      setError('Failed to create section');
    }
    setCreating(false);
  };

  // ──── Soft Delete (move to trash) ────
  const deleteSection = async (id, title) => {
    try {
      const { error: err } = await supabase
        .from('sections')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id);
      if (err) throw err;
      setSections(prev => prev.filter(s => s.id !== id));
      await logHistory('deleted_section', id, { title });
    } catch (err) {
      console.error('Delete error:', err);
    }
    setMenuOpen(null);
  };

  // ──── Restore from Trash ────
  const restoreSection = async (id) => {
    try {
      const { error: err } = await supabase
        .from('sections')
        .update({ deleted_at: null })
        .eq('id', id);
      if (err) throw err;
      setTrashSections(prev => prev.filter(s => s.id !== id));
      await logHistory('restored_section', id);
    } catch (err) {
      console.error('Restore error:', err);
    }
  };

  // ──── Permanent Delete ────
  const permanentDelete = async (id) => {
    if (!window.confirm('Permanently delete this section? This cannot be undone.')) return;
    try {
      const { error: err } = await supabase
        .from('sections')
        .delete()
        .eq('id', id);
      if (err) throw err;
      setTrashSections(prev => prev.filter(s => s.id !== id));
    } catch (err) {
      console.error('Permanent delete error:', err);
    }
  };

  // ──── Format Date ────
  const formatDate = (d) => {
    if (!d) return '';
    const date = new Date(d);
    const now = new Date();
    const diff = now - date;
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
  };

  // ──── View Title ────
  const viewTitle = currentView === 'trash' ? 'Trash' : currentView === 'history' ? 'History' : 'My Notes';

  return (
    <AppLayout>
      <TopBar title={viewTitle}>
        {currentView === 'notes' && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn-primary !py-2 !px-4 text-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={16} />
            New Section
          </button>
        )}
      </TopBar>

      <div className="flex-1 overflow-y-auto p-6 lg:p-8">
        <div className="max-w-6xl mx-auto">

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-error-container/30 text-error text-sm mb-6 animate-slide-down">
              <AlertCircle size={16} />
              {error}
              <button onClick={() => setError('')} className="ml-auto cursor-pointer"><X size={14} /></button>
            </div>
          )}

          {/* ════════════ MY NOTES VIEW ════════════ */}
          {currentView === 'notes' && (
            <>
              <div className="mb-8">
                <h1 className="text-headline-md font-display mb-1">My Notes</h1>
                <p className="text-on-surface-variant text-sm">
                  {sections.length > 0
                    ? `${sections.length} section${sections.length !== 1 ? 's' : ''} in your workspace`
                    : 'Create your first section to get started'}
                </p>
              </div>

              {loading ? (
                <div className="flex items-center justify-center py-20">
                  <Loader2 size={32} className="text-primary animate-spin" />
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-8">
                    {/* Create new card */}
                    <button
                      onClick={() => setShowCreateModal(true)}
                      className="note-card flex flex-col items-center justify-center min-h-[180px] border-2 border-dashed border-outline-variant/30 hover:border-primary/30 transition-all group cursor-pointer text-center"
                    >
                      <div className="w-12 h-12 rounded-full bg-primary-fixed/30 flex items-center justify-center mb-3 group-hover:bg-primary-fixed/50 transition-colors">
                        <Plus size={24} className="text-primary" />
                      </div>
                      <p className="font-display font-semibold text-on-surface">Capture a thought</p>
                      <p className="text-xs text-on-surface-variant mt-1">Start a new section to organize ideas.</p>
                    </button>

                    {/* User sections */}
                    {sections.map((section) => (
                      <div
                        key={section.id}
                        className="note-card min-h-[180px] flex flex-col relative group cursor-pointer"
                        onClick={() => navigate(`/workspace/${section.id}`)}
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <FileText size={16} className="text-primary" />
                          </div>
                          <div className="relative">
                            <button
                              onClick={(e) => { e.stopPropagation(); setMenuOpen(menuOpen === section.id ? null : section.id); }}
                              className="p-1 rounded-md text-outline opacity-0 group-hover:opacity-100 hover:text-on-surface hover:bg-surface-container-highest transition-all cursor-pointer"
                            >
                              <MoreHorizontal size={16} />
                            </button>
                            {menuOpen === section.id && (
                              <div className="absolute right-0 top-8 w-44 bg-surface-container-lowest rounded-lg shadow-elevated border border-ghost py-1 z-20 animate-scale-in">
                                <button
                                  onClick={(e) => { e.stopPropagation(); deleteSection(section.id, section.title); }}
                                  className="flex items-center gap-2 w-full px-3 py-2 text-sm text-error hover:bg-error-container/20 transition-colors cursor-pointer"
                                >
                                  <Trash2 size={14} /> Move to Trash
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        <h3 className="font-display font-semibold text-on-surface mb-2 line-clamp-1">{section.title}</h3>
                        <p className="text-sm text-on-surface-variant flex-1 line-clamp-3 leading-relaxed">
                          {section.description || 'No description yet. Click to open and start adding content.'}
                        </p>

                        <div className="flex items-center gap-2 mt-4 pt-3 text-xs text-outline">
                          <Clock size={12} />
                          <span>{formatDate(section.updated_at)}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Empty state */}
                  {sections.length === 0 && (
                    <div className="text-center py-16 animate-fade-in">
                      <div className="w-20 h-20 rounded-2xl bg-primary-fixed/20 flex items-center justify-center mx-auto mb-5">
                        <FileText size={36} className="text-primary" />
                      </div>
                      <h2 className="text-headline-md font-display mb-2">No sections yet</h2>
                      <p className="text-on-surface-variant max-w-md mx-auto mb-6">
                        Create your first section to start uploading documents and let NoteFlow AI analyze them.
                      </p>
                      <button
                        onClick={() => setShowCreateModal(true)}
                        className="btn-primary !py-3 !px-6 text-sm inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Plus size={16} /> Create Your First Section
                      </button>
                    </div>
                  )}

                  {sections.length > 0 && (
                    <div className="text-center py-12 animate-fade-in">
                      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary-fixed/20 mb-4">
                        <Sparkles size={16} className="text-primary" />
                        <span className="text-sm font-medium text-primary">AI-Powered</span>
                      </div>
                      <h2 className="text-headline-md font-display mb-2">Clarity through AI curation</h2>
                      <p className="text-on-surface-variant max-w-lg mx-auto">
                        Upload documents, and let NoteFlow AI summarize, generate study guides, answer questions, and create timelines from your content.
                      </p>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {/* ════════════ HISTORY VIEW ════════════ */}
          {currentView === 'history' && (
            <>
              <div className="mb-8">
                <h1 className="text-headline-md font-display mb-1">History</h1>
                <p className="text-on-surface-variant text-sm">Your recent activity across all sections</p>
              </div>

              {historyLoading ? (
                <div className="flex items-center justify-center py-20">
                  <Loader2 size={32} className="text-primary animate-spin" />
                </div>
              ) : historyItems.length === 0 ? (
                <div className="text-center py-16 animate-fade-in">
                  <div className="w-20 h-20 rounded-2xl bg-primary-fixed/20 flex items-center justify-center mx-auto mb-5">
                    <HistoryIcon size={36} className="text-primary" />
                  </div>
                  <h2 className="text-headline-md font-display mb-2">No activity yet</h2>
                  <p className="text-on-surface-variant max-w-md mx-auto">
                    Your activity will appear here as you create sections and upload documents.
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  {historyItems.map((item) => (
                    <div
                      key={item.id}
                      className="note-card !p-4 flex items-center gap-4 cursor-pointer hover:shadow-md transition-all"
                      onClick={() => item.section_id && navigate(`/workspace/${item.section_id}`)}
                    >
                      <div className="w-10 h-10 rounded-xl bg-surface-container-highest flex items-center justify-center flex-shrink-0">
                        {historyIcons[item.action] || <Clock size={16} className="text-outline" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-on-surface">
                          {historyLabels[item.action] || item.action}
                        </p>
                        <p className="text-xs text-on-surface-variant truncate">
                          {item.sections?.title || item.metadata?.title || 'Unknown section'}
                        </p>
                      </div>
                      <div className="text-xs text-outline flex-shrink-0">
                        {formatDate(item.created_at)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* ════════════ TRASH VIEW ════════════ */}
          {currentView === 'trash' && (
            <>
              <div className="mb-8">
                <h1 className="text-headline-md font-display mb-1">Trash</h1>
                <p className="text-on-surface-variant text-sm">
                  {trashSections.length > 0
                    ? `${trashSections.length} section${trashSections.length !== 1 ? 's' : ''} in trash`
                    : 'Trash is empty'}
                </p>
              </div>

              {trashLoading ? (
                <div className="flex items-center justify-center py-20">
                  <Loader2 size={32} className="text-primary animate-spin" />
                </div>
              ) : trashSections.length === 0 ? (
                <div className="text-center py-16 animate-fade-in">
                  <div className="w-20 h-20 rounded-2xl bg-surface-container-highest flex items-center justify-center mx-auto mb-5">
                    <Trash2 size={36} className="text-outline" />
                  </div>
                  <h2 className="text-headline-md font-display mb-2">Trash is empty</h2>
                  <p className="text-on-surface-variant max-w-md mx-auto">
                    Deleted sections will appear here. You can restore or permanently remove them.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {trashSections.map((section) => (
                    <div key={section.id} className="note-card min-h-[160px] flex flex-col opacity-75">
                      <div className="flex items-center gap-2 mb-3">
                        <Trash2 size={16} className="text-error" />
                      </div>
                      <h3 className="font-display font-semibold text-on-surface mb-2 line-clamp-1">{section.title}</h3>
                      <p className="text-sm text-on-surface-variant flex-1 line-clamp-2 leading-relaxed">
                        {section.description || 'No description'}
                      </p>
                      <div className="flex items-center gap-2 mt-4 pt-3 border-t border-ghost">
                        <button
                          onClick={() => restoreSection(section.id)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-primary bg-primary-fixed/20 hover:bg-primary-fixed/30 transition-colors cursor-pointer"
                        >
                          <RotateCcw size={12} /> Restore
                        </button>
                        <button
                          onClick={() => permanentDelete(section.id)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-error bg-error-container/20 hover:bg-error-container/30 transition-colors cursor-pointer"
                        >
                          <Trash2 size={12} /> Delete Forever
                        </button>
                      </div>
                      <p className="text-[10px] text-outline mt-2">Deleted {formatDate(section.deleted_at)}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Create Section Modal */}
      <CreateSectionModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreate={createSection}
        creating={creating}
      />
    </AppLayout>
  );
}
