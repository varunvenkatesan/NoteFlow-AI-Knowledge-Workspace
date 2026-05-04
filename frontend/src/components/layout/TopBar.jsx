import { Search, Bell } from 'lucide-react';
import { BrandMark } from '../brand/BrandLogo';

export default function TopBar({ title, children }) {
  return (
    <header className="h-16 px-6 flex items-center justify-between bg-surface-container-lowest/80 backdrop-blur-md border-b border-ghost z-10 flex-shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <BrandMark size="xs" />
        <h2 className="font-display font-semibold text-lg text-on-surface truncate">
          {title || 'Dashboard'}
        </h2>
      </div>

      <div className="flex items-center gap-3">
        {/* Search */}
        <div className="relative hidden md:block">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-outline" />
          <input
            type="text"
            placeholder="Search notes..."
            className="input-fluid pl-9 pr-4 py-2 text-sm w-64 rounded-lg"
          />
        </div>

        {/* Notifications */}
        <button className="relative p-2 rounded-lg text-outline hover:text-on-surface hover:bg-surface-container-highest transition-colors cursor-pointer">
          <Bell size={20} />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-primary rounded-full" />
        </button>

        {/* Actions from parent */}
        {children}
      </div>
    </header>
  );
}
