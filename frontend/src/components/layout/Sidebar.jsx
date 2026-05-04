import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  FileText, History as HistoryIcon,
  Trash2, Settings, ChevronLeft, ChevronRight, LogOut
} from 'lucide-react';
import { useState } from 'react';
import BrandLogo from '../brand/BrandLogo';

const navItems = [
  { to: '/dashboard', icon: FileText, label: 'My Notes', matchParam: null },
  { to: '/dashboard?view=history', icon: HistoryIcon, label: 'History', matchParam: 'history' },
  { to: '/dashboard?view=trash', icon: Trash2, label: 'Trash', matchParam: 'trash' },
];

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const { user, profile, signOut } = useAuth();
  const location = useLocation();

  const isActive = (item) => {
    if (item.matchParam === null) {
      // "My Notes" is active when on /dashboard with no view param or view=notes
      const params = new URLSearchParams(location.search);
      const view = params.get('view');
      return location.pathname === '/dashboard' && (!view || view === 'notes');
    }
    const params = new URLSearchParams(location.search);
    return location.pathname === '/dashboard' && params.get('view') === item.matchParam;
  };

  return (
    <aside
      className={`
        flex flex-col h-full
        ${collapsed ? 'w-[72px]' : 'w-64'}
        transition-all duration-300 ease-in-out
        bg-surface-container-low
        border-r border-ghost
        py-5 relative flex-shrink-0
      `}
    >
      {/* Logo */}
      <div className={`px-5 mb-8 ${collapsed ? 'flex justify-center' : ''}`}>
        <BrandLogo
          size="sm"
          showText={!collapsed}
          className={collapsed ? 'justify-center' : ''}
          textClassName={!collapsed ? 'animate-fade-in' : ''}
        />
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 space-y-1">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={`
              flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer
              transition-all duration-200 group
              ${isActive(item)
                ? 'bg-surface-container-lowest shadow-sm text-on-surface'
                : 'text-on-surface-variant hover:bg-surface-container-highest'
              }
            `}
          >
            <item.icon
              size={20}
              className={`flex-shrink-0 transition-colors duration-200
                ${isActive(item) ? 'text-primary' : 'text-outline group-hover:text-on-surface'}
              `}
            />
            {!collapsed && (
              <span className="font-medium text-sm truncate">{item.label}</span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Bottom Section */}
      <div className="px-3 mt-auto space-y-1">
        {/* Settings */}
        <NavLink
          to="/settings"
          className={`
            flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer
            transition-all duration-200 group
            ${location.pathname === '/settings'
              ? 'bg-surface-container-lowest shadow-sm text-on-surface'
              : 'text-on-surface-variant hover:bg-surface-container-highest'
            }
          `}
        >
          <Settings
            size={20}
            className={`flex-shrink-0 transition-colors
              ${location.pathname === '/settings' ? 'text-primary' : 'text-outline group-hover:text-on-surface'}
            `}
          />
          {!collapsed && <span className="font-medium text-sm">Settings</span>}
        </NavLink>

        {/* User info */}
        <div className={`flex items-center gap-3 px-3 py-3 mt-2 border-t border-ghost ${collapsed ? 'justify-center' : ''}`}>
          <div className="w-8 h-8 rounded-full bg-signature-gradient flex items-center justify-center text-white font-display font-bold text-xs flex-shrink-0">
            {(profile?.full_name || user?.user_metadata?.full_name || user?.email || 'A')[0].toUpperCase()}
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-on-surface truncate">
                {profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User'}
              </p>
              <p className="text-xs text-on-surface-variant truncate capitalize">
                {profile?.plan || 'Free'} Plan
              </p>
            </div>
          )}
          {!collapsed && (
            <button
              onClick={signOut}
              className="p-1.5 rounded-md text-outline hover:text-error hover:bg-error-container/30 transition-colors cursor-pointer"
              title="Sign out"
            >
              <LogOut size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Collapse toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-20 w-6 h-6 rounded-full bg-surface-container-lowest border border-ghost flex items-center justify-center text-outline hover:text-primary transition-colors cursor-pointer shadow-sm z-10"
      >
        {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
      </button>
    </aside>
  );
}
