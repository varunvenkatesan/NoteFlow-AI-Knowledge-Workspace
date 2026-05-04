import { useState, useEffect } from 'react';
import AppLayout from '../components/layout/AppLayout';
import TopBar from '../components/layout/TopBar';
import { useAuth } from '../contexts/AuthContext';
import {
  User2, Palette, Bell, Briefcase, Puzzle, Shield,
  CreditCard, Sun, Moon, Monitor, Loader2, Check,
  Sparkles, Users
} from 'lucide-react';

const settingsSections = [
  { id: 'account', icon: User2, label: 'Account' },
  { id: 'appearance', icon: Palette, label: 'Appearance' },
  { id: 'notifications', icon: Bell, label: 'Notifications' },
  { id: 'workspace', icon: Briefcase, label: 'Workspace' },
  { id: 'integrations', icon: Puzzle, label: 'Integrations' },
  { id: 'privacy', icon: Shield, label: 'Privacy' },
  { id: 'billing', icon: CreditCard, label: 'Billing' },
];

export default function SettingsPage() {
  const { user, profile, signOut, updateProfile } = useAuth();
  const [activeSection, setActiveSection] = useState('account');
  const [fullName, setFullName] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [theme, setTheme] = useState('light');
  const [fontSize, setFontSize] = useState(16);
  const [accentColor, setAccentColor] = useState('#4648d4');

  // Sync fullName when profile loads or changes
  useEffect(() => {
    if (profile?.full_name) {
      console.log('[Settings] Profile loaded, syncing name:', profile.full_name);
      setFullName(profile.full_name);
    }
  }, [profile]);

  const handleSaveName = async () => {
    if (!fullName.trim()) return;
    setSaving(true);
    console.log('[Settings] Saving name:', fullName.trim());
    await updateProfile({ full_name: fullName.trim() });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const accentColors = [
    '#4648d4', '#6366f1', '#8b5cf6', '#ec4899',
    '#ef4444', '#f97316', '#eab308', '#22c55e',
    '#06b6d4', '#3b82f6',
  ];

  const renderSection = () => {
    switch (activeSection) {
      case 'account':
        return (
          <div className="space-y-8 animate-fade-in">
            <div>
              <h3 className="text-title-md font-display font-semibold mb-1">Account</h3>
              <p className="text-sm text-on-surface-variant">Manage your personal information and credentials.</p>
            </div>

            <div className="space-y-5">
              <div>
                <label className="text-label-md text-on-surface-variant mb-1.5 block">Full name</label>
                <div className="flex gap-3">
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="input-fluid flex-1"
                  />
                  <button
                    onClick={handleSaveName}
                    disabled={saving}
                    className="btn-primary !py-2 !px-4 text-sm flex items-center gap-1.5"
                  >
                    {saving ? <Loader2 size={14} className="animate-spin" /> : saved ? <Check size={14} /> : null}
                    {saved ? 'Saved!' : 'Save'}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-label-md text-on-surface-variant mb-1.5 block">Email</label>
                <input
                  type="email"
                  value={user?.email || ''}
                  className="input-fluid opacity-60"
                  disabled
                />
                <p className="text-xs text-outline mt-1">Email cannot be changed here. Contact support.</p>
              </div>

              <div>
                <label className="text-label-md text-on-surface-variant mb-1.5 block">Password</label>
                <button className="btn-secondary text-sm !py-2 cursor-pointer">Change password</button>
              </div>

              <div className="pt-4 border-t border-ghost">
                <button
                  onClick={signOut}
                  className="text-sm text-error font-medium hover:text-error/80 transition-colors cursor-pointer"
                >
                  Sign out of all devices
                </button>
              </div>
            </div>
          </div>
        );

      case 'appearance':
        return (
          <div className="space-y-8 animate-fade-in">
            <div>
              <h3 className="text-title-md font-display font-semibold mb-1">Appearance</h3>
              <p className="text-sm text-on-surface-variant">Customize how NoteFlow looks on your device.</p>
            </div>

            {/* Theme */}
            <div>
              <label className="text-label-md text-on-surface-variant mb-3 block">Interface Theme</label>
              <p className="text-xs text-outline mb-3">Switch between light and dark modes.</p>
              <div className="flex gap-3">
                {[
                  { id: 'light', icon: Sun, label: 'Light' },
                  { id: 'dark', icon: Moon, label: 'Dark' },
                  { id: 'system', icon: Monitor, label: 'System' },
                ].map(({ id, icon: Icon, label }) => (
                  <button
                    key={id}
                    onClick={() => setTheme(id)}
                    className={`
                      flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer
                      ${theme === id
                        ? 'bg-surface-container-lowest shadow-sm text-on-surface border border-ghost'
                        : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-highest'
                      }
                    `}
                  >
                    <Icon size={16} />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Font Size */}
            <div>
              <label className="text-label-md text-on-surface-variant mb-3 block">Font Size</label>
              <p className="text-xs text-outline mb-3">Adjust the legibility of your notes.</p>
              <div className="flex items-center gap-4">
                <span className="text-xs text-outline w-6">A</span>
                <input
                  type="range"
                  min="12"
                  max="20"
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="flex-1 accent-primary cursor-pointer"
                />
                <span className="text-lg text-outline w-6">A</span>
                <span className="text-sm text-on-surface-variant ml-2">{fontSize}px</span>
              </div>
            </div>

            {/* Accent Color */}
            <div>
              <label className="text-label-md text-on-surface-variant mb-3 block">Accent Color</label>
              <p className="text-xs text-outline mb-3">Personalize your primary interaction color.</p>
              <div className="flex gap-2.5">
                {accentColors.map(color => (
                  <button
                    key={color}
                    onClick={() => setAccentColor(color)}
                    className={`
                      w-8 h-8 rounded-full transition-all cursor-pointer
                      ${accentColor === color ? 'ring-2 ring-offset-2 ring-primary scale-110' : 'hover:scale-110'}
                    `}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>
          </div>
        );

      case 'billing':
        return (
          <div className="space-y-8 animate-fade-in">
            <div>
              <h3 className="text-title-md font-display font-semibold mb-1">Billing</h3>
              <p className="text-sm text-on-surface-variant">Manage your subscription and usage metrics.</p>
            </div>

            {/* Plan Card */}
            <div className="note-card !p-6 border-2 border-primary/20">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Sparkles size={18} className="text-primary" />
                  <h4 className="font-display font-bold text-lg">NoteFlow Pro</h4>
                </div>
                <span className="px-3 py-1 rounded-full bg-primary-fixed/30 text-primary text-xs font-semibold">ACTIVE</span>
              </div>
              <p className="text-2xl font-display font-bold text-on-surface mb-1">$12.00 <span className="text-sm font-normal text-on-surface-variant">/ billed monthly</span></p>

              <div className="space-y-4 mt-6">
                {/* AI Summaries */}
                <div>
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="text-on-surface-variant flex-center gap-1.5"><Sparkles size={14} className="inline" /> AI Smart Summaries</span>
                    <span className="font-medium text-on-surface">42 / 50 used</span>
                  </div>
                  <div className="w-full h-2 bg-surface-container-highest rounded-full overflow-hidden">
                    <div className="h-full bg-signature-gradient rounded-full" style={{ width: '84%' }} />
                  </div>
                </div>

                {/* Collaborators */}
                <div>
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="text-on-surface-variant"><Users size={14} className="inline" /> Workspace Collaborators</span>
                    <span className="font-medium text-on-surface">8 / 10 used</span>
                  </div>
                  <div className="w-full h-2 bg-surface-container-highest rounded-full overflow-hidden">
                    <div className="h-full bg-primary rounded-full" style={{ width: '80%' }} />
                  </div>
                </div>
              </div>

              <p className="text-xs text-outline mt-4">Resets in 12 days</p>

              <div className="flex gap-3 mt-6">
                <button className="btn-primary !py-2 !px-4 text-sm">Upgrade Plan</button>
                <button className="btn-ghost text-sm">Manage Billing</button>
              </div>
            </div>
          </div>
        );

      default:
        return (
          <div className="text-center py-16 animate-fade-in">
            <div className="w-16 h-16 rounded-full bg-surface-container-low flex items-center justify-center mx-auto mb-4">
              {settingsSections.find(s => s.id === activeSection)?.icon &&
                (() => {
                  const Icon = settingsSections.find(s => s.id === activeSection).icon;
                  return <Icon size={24} className="text-outline" />;
                })()
              }
            </div>
            <h3 className="text-title-md font-display font-semibold mb-2 capitalize">{activeSection}</h3>
            <p className="text-on-surface-variant text-sm">This section is coming soon.</p>
          </div>
        );
    }
  };

  return (
    <AppLayout>
      <TopBar title="Settings" />

      <div className="flex-1 flex overflow-hidden">
        {/* Settings Sidebar */}
        <div className="w-56 border-r border-ghost p-4 hidden md:block flex-shrink-0 bg-surface-container-low/30">
          {/* Storage */}
          <div className="mb-6 px-2">
            <p className="text-label-md text-on-surface-variant mb-2">Cloud Storage</p>
            <div className="flex justify-between text-xs text-outline mb-1">
              <span>1.5GB of 2GB used</span>
            </div>
            <div className="w-full h-1.5 bg-surface-container-highest rounded-full overflow-hidden">
              <div className="h-full bg-signature-gradient rounded-full" style={{ width: '75%' }} />
            </div>
          </div>

          <nav className="space-y-0.5">
            {settingsSections.map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                onClick={() => setActiveSection(id)}
                className={`
                  flex items-center gap-2.5 w-full px-3 py-2.5 rounded-lg text-sm font-medium
                  transition-all cursor-pointer
                  ${activeSection === id
                    ? 'bg-surface-container-lowest shadow-sm text-on-surface'
                    : 'text-on-surface-variant hover:bg-surface-container-highest'
                  }
                `}
              >
                <Icon size={16} className={activeSection === id ? 'text-primary' : 'text-outline'} />
                {label}
              </button>
            ))}
          </nav>
        </div>

        {/* Settings Content */}
        <div className="flex-1 overflow-y-auto p-6 lg:p-10">
          <div className="max-w-2xl">
            {/* Mobile section selector */}
            <div className="md:hidden mb-6">
              <select
                value={activeSection}
                onChange={(e) => setActiveSection(e.target.value)}
                className="input-fluid"
              >
                {settingsSections.map(({ id, label }) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </select>
            </div>

            {renderSection()}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
