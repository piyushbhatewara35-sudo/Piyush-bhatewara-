import React, { useState } from 'react';
import {
  LayoutDashboard,
  CalendarClock,
  Target,
  BarChart3,
  Trophy,
  Sparkles,
  Code2,
  FileSpreadsheet,
  Sun,
  Moon,
  Download,
  RotateCcw,
  LogOut,
  X,
} from 'lucide-react';
import { AuthUser, NavSection } from '../types/dashboard';

interface SidebarProps {
  user: AuthUser;
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onExportData: () => void;
  onResetData: () => void;
  onLogout: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  openDeadlinesCount: number;
  pendingTasksCount: number;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'schedule', label: 'Tasks & Schedule', icon: CalendarClock },
  { id: 'deadlines', label: 'Deadlines', icon: Target },
  { id: 'analytics', label: 'Productivity Analysis', icon: BarChart3 },
  { id: 'achievements', label: 'Achievements', icon: Trophy },
  { id: 'sheets', label: 'Google Sheets Sync', icon: FileSpreadsheet },
  { id: 'assistant', label: 'Gemini AI Assistant', icon: Sparkles },
  { id: 'coderunner', label: 'Code Runner', icon: Code2 },
];

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  activeSection,
  onSelectSection,
  theme,
  onToggleTheme,
  onExportData,
  onResetData,
  onLogout,
  mobileOpen,
  onCloseMobile,
  openDeadlinesCount,
  pendingTasksCount,
}) => {
  const [imgError, setImgError] = useState(false);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 pb-10">
      <div className="overflow-y-auto">
        {/* Profile Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
              {!imgError ? (
                <img
                  src="/src/assets/images/avatar_piyush_1795571109326.jpg"
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">PB</span>
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                {user.name}
              </p>
              <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {user.phone}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Workspace sections" className="px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            const trailingCount =
              item.id === 'schedule'
                ? pendingTasksCount
                : item.id === 'deadlines'
                ? openDeadlinesCount
                : null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 min-h-[42px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {trailingCount !== null && trailingCount > 0 && (
                  <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 shrink-0">
                    {trailingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Workspace Controls */}
      <div className="px-3 py-3 border-t border-slate-200 dark:border-slate-800 space-y-1">
        <button
          type="button"
          onClick={onToggleTheme}
          className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100 transition-colors whitespace-nowrap"
        >
          {theme === 'light' ? (
            <Moon className="h-4 w-4 text-slate-400" />
          ) : (
            <Sun className="h-4 w-4 text-slate-400" />
          )}
          <span>{theme === 'light' ? 'Dark Appearance' : 'Light Appearance'}</span>
        </button>

        <button
          type="button"
          onClick={onExportData}
          className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100 transition-colors whitespace-nowrap"
        >
          <Download className="h-4 w-4 text-slate-400" />
          <span>Export Backup JSON</span>
        </button>

        <button
          type="button"
          onClick={onResetData}
          className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100 transition-colors whitespace-nowrap"
        >
          <RotateCcw className="h-4 w-4 text-slate-400" />
          <span>Reset Sample Data</span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors whitespace-nowrap"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[252px] shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[272px] max-w-[85vw] h-full z-10">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
