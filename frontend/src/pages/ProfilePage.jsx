import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import TopBar from '../components/layout/TopBar';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import {
  Edit3, FileText, Clock, Mail, Shield,
  Loader2, Camera, ExternalLink
} from 'lucide-react';

export default function ProfilePage() {
  const { user, profile, fetchProfile } = useAuth();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [recentSections, setRecentSections] = useState([]);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
      setBio(profile.bio || '');
    }
  }, [profile]);

  useEffect(() => {
    if (user) fetchRecentSections();
  }, [user]);

  const fetchRecentSections = async () => {
    const { data } = await supabase
      .from('sections')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_deleted', false)
      .order('updated_at', { ascending: false })
      .limit(3);
    if (data) setRecentSections(data);
  };

  const handleSave = async () => {
    setSaving(true);
    await supabase
      .from('profiles')
      .update({ full_name: fullName, bio: bio })
      .eq('id', user.id);
    await fetchProfile(user.id);
    setEditing(false);
    setSaving(false);
  };

  return (
    <AppLayout>
      <TopBar title="Profile" />

      <div className="flex-1 overflow-y-auto p-6 lg:p-8">
        <div className="max-w-3xl mx-auto">
          {/* Profile Header */}
          <div className="note-card !p-8 mb-8 animate-slide-up">
            <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
              {/* Avatar */}
              <div className="relative group">
                <div className="w-24 h-24 rounded-2xl bg-signature-gradient flex items-center justify-center text-white font-display font-bold text-3xl shadow-ghost-lift">
                  {profile?.full_name?.[0] || user?.email?.[0]?.toUpperCase() || 'A'}
                </div>
                <button className="absolute inset-0 rounded-2xl bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer">
                  <Camera size={20} className="text-white" />
                </button>
              </div>

              {/* Info */}
              <div className="flex-1">
                {editing ? (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Full name"
                      className="input-fluid text-lg font-display font-bold"
                    />
                    <textarea
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Write a short bio..."
                      className="input-fluid resize-none"
                      rows={2}
                    />
                    <div className="flex gap-2">
                      <button onClick={handleSave} disabled={saving} className="btn-primary !py-2 !px-4 text-sm flex items-center gap-1.5">
                        {saving ? <Loader2 size={14} className="animate-spin" /> : null}
                        Save
                      </button>
                      <button onClick={() => setEditing(false)} className="btn-ghost text-sm">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <h1 className="text-headline-md font-display mb-1">
                      {profile?.full_name || 'User'}
                    </h1>
                    <p className="text-on-surface-variant flex items-center gap-2 text-sm mb-3">
                      <Mail size={14} />
                      {user?.email}
                    </p>
                    <p className="text-on-surface-variant text-sm leading-relaxed mb-4">
                      {profile?.bio || 'No bio yet. Click "Edit Profile" to add one.'}
                    </p>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => setEditing(true)}
                        className="btn-secondary text-sm !py-2 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 size={14} /> Edit Profile
                      </button>
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-primary-fixed/30 text-primary text-xs font-semibold">
                        <Shield size={12} /> {profile?.plan?.toUpperCase() || 'FREE'} Plan
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Recent Notes */}
          <div className="animate-slide-up delay-200">
            <h2 className="text-title-md font-display font-semibold mb-4">Recent Sections</h2>

            {recentSections.length === 0 ? (
              <div className="note-card text-center py-12">
                <FileText size={32} className="text-outline-variant mx-auto mb-3" />
                <p className="text-on-surface-variant">No sections yet</p>
                <button
                  onClick={() => navigate('/dashboard')}
                  className="btn-primary !py-2 !px-4 text-sm mt-4"
                >
                  Create your first section
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {recentSections.map((section) => (
                  <div
                    key={section.id}
                    onClick={() => navigate(`/workspace/${section.id}`)}
                    className="note-card flex items-center gap-4 cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-lg bg-primary-fixed/30 flex items-center justify-center flex-shrink-0">
                      <FileText size={18} className="text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-display font-semibold text-on-surface truncate">{section.title}</h3>
                      <p className="text-xs text-on-surface-variant truncate">
                        {section.description || 'No description'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-outline flex-shrink-0">
                      <Clock size={12} />
                      <span>
                        {new Date(section.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                    <ExternalLink size={14} className="text-outline flex-shrink-0" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
