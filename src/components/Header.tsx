import React, { useState } from 'react';
import { Bell, Menu, Plus, CheckCheck, FileSpreadsheet } from 'lucide-react';
import { DeadlineNotification, NavSection, SheetConnectionMeta } from '../types/dashboard';

interface HeaderProps {
  activeSection: NavSection;
  notifications: DeadlineNotification[];
  sheetConnection: SheetConnectionMeta | null;
  hasUnsyncedChanges: boolean;
  onMarkAllNotificationsRead: () => void;
  onOpenMobileMenu: () => void;
  onOpenNewTask: () => void;
  onOpenNewDeadline: () => void;
  onOpenNewGoal: () => void;
  onNavigate: (section: NavSection) => void;
}

const SECTION_TITLES: Record<NavSection, string> = {
  overview: 'Overview',
  schedule: 'Tasks & Schedule',
  deadlines: 'Deadlines',
  analytics: 'Productivity Analysis',
  achievements: 'Achievements',
  sheets: 'Google Sheets Sync',
  assistant: 'Gemini AI Assistant',
  coderunner: 'Code Runner',
};

export const Header: React.FC<HeaderProps> = ({
  activeSection,
  notifications,
  sheetConnection,
  hasUnsyncedChanges,
  onMarkAllNotificationsRead,
  onOpenMobileMenu,
  onOpenNewTask,
  onOpenNewDeadline,
  onOpenNewGoal,
  onNavigate,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);

  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  const primaryAction =
    activeSection === 'deadlines'
      ? { label: 'New Deadline', onClick: onOpenNewDeadline }
      : activeSection === 'achievements'
      ? { label: 'New Goal', onClick: onOpenNewGoal }
      : { label: 'New Task', onClick: onOpenNewTask };

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800">
      <div className="flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 h-16">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="hidden sm:inline text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Piyush Bhatewara
            </span>
            <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
            <h1 className="font-semibold text-slate-900 dark:text-slate-100 truncate">
              {SECTION_TITLES[activeSection]}
            </h1>
            <span className="hidden md:inline text-slate-300 dark:text-slate-700">·</span>
            <span className="hidden md:inline text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {todayLabel}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 relative">
          {activeSection !== 'sheets' && (
            <button
              type="button"
              onClick={() => onNavigate('sheets')}
              title={
                sheetConnection
                  ? `Connected to ${sheetConnection.title}`
                  : 'Connect Google Sheets'
              }
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 min-h-[40px] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet
                className={`h-4 w-4 ${
                  sheetConnection && hasUnsyncedChanges
                    ? 'text-amber-600 dark:text-amber-400'
                    : sheetConnection
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-400'
                }`}
              />
              <span>
                {sheetConnection
                  ? hasUnsyncedChanges
                    ? 'Sync Pending'
                    : 'Sheets Synced'
                  : 'Connect Sheet'}
              </span>
            </button>
          )}

          {/* Working Automatic Deadline Notification Center */}
          <button
            type="button"
            onClick={() => setNotifOpen((o) => !o)}
            aria-label="Toggle deadline notifications"
            className="relative inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 min-h-[40px] min-w-[40px] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-red-600 text-[10px] font-mono font-semibold text-white flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-12 w-80 sm:w-96 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg z-40">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Automatic Deadline Alerts
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>Mark read</span>
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {notifications.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    No deadline alerts triggered yet. You will be alerted automatically as cutoffs approach.
                  </p>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        onNavigate('deadlines');
                        setNotifOpen(false);
                      }}
                      className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                        !n.read ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                      }`}
                    >
                      <p
                        className={`text-xs font-semibold ${
                          n.level === 'overdue'
                            ? 'text-red-600 dark:text-red-400'
                            : n.level === 'critical'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {n.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {n.message}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={primaryAction.onClick}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 min-h-[40px] text-xs font-semibold text-white hover:bg-blue-700 active:bg-blue-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>{primaryAction.label}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
