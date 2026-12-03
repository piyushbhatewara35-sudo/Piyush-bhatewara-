import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  FileSpreadsheet,
  FolderSearch,
  Link2,
  PlusCircle,
  RefreshCw,
  UploadCloud,
  DownloadCloud,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Search,
  Unlink,
  Loader2,
  LogOut,
  ShieldAlert,
} from 'lucide-react';
import {
  AchievementComputed,
  DashboardState,
  SheetConnectionMeta,
} from '../types/dashboard';
import {
  createRecommendedSpreadsheet,
  DriveSpreadsheetFile,
  extractSpreadsheetId,
  GoogleAuthExpiredError,
  inspectSpreadsheet,
  listDriveSpreadsheets,
  openGoogleDrivePicker,
  pullDashboardFromSheet,
  PulledSheetData,
  pushDashboardToSheet,
  SHEET_TABS,
  SpreadsheetInspection,
} from '../services/googleSheets';
import { googleSignIn, googleSignOut } from '../services/googleAuth';

interface GoogleSheetsSyncViewProps {
  googleUser: User | null;
  googleAccessToken: string | null;
  onGoogleAuthSuccess: (user: User, token: string) => void;
  onGoogleAuthExpired: () => void;
  onGoogleSignedOut: () => void;
  state: DashboardState;
  achievements: AchievementComputed[];
  connectionMeta: SheetConnectionMeta | null;
  hasUnsyncedChanges: boolean;
  onConnectSpreadsheet: (meta: SheetConnectionMeta) => void;
  onDisconnectSpreadsheet: () => void;
  onSyncCompleted: (syncedAtISO: string) => void;
  onApplyPulledData: (pulled: PulledSheetData, mode: 'merge' | 'replace') => void;
}

export const GoogleSheetsSyncView: React.FC<GoogleSheetsSyncViewProps> = ({
  googleUser,
  googleAccessToken,
  onGoogleAuthSuccess,
  onGoogleAuthExpired,
  onGoogleSignedOut,
  state,
  achievements,
  connectionMeta,
  hasUnsyncedChanges,
  onConnectSpreadsheet,
  onDisconnectSpreadsheet,
  onSyncCompleted,
  onApplyPulledData,
}) => {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Connection mode inputs
  const [newSheetTitle, setNewSheetTitle] = useState(
    'Piyush Bhatewara — Productivity & Deadline Hub'
  );
  const [urlOrIdInput, setUrlOrIdInput] = useState('');
  const [driveSearch, setDriveSearch] = useState('');
  const [driveFiles, setDriveFiles] = useState<DriveSpreadsheetFile[]>([]);
  const [loadingDrive, setLoadingDrive] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Inspection & Confirmation dialogs
  const [inspection, setInspection] = useState<SpreadsheetInspection | null>(null);
  const [confirmPushOpen, setConfirmPushOpen] = useState(false);
  const [confirmCreateOpen, setConfirmCreateOpen] = useState(false);
  const [pullPreview, setPullPreview] = useState<PulledSheetData | null>(null);
  const [pullMergeMode, setPullMergeMode] = useState<'merge' | 'replace'>('merge');

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof GoogleAuthExpiredError) {
        onGoogleAuthExpired();
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Google Sheets operation failed.');
      }
    },
    [onGoogleAuthExpired]
  );

  const loadDriveFiles = useCallback(
    async (token: string, query: string = '') => {
      setLoadingDrive(true);
      setError(null);
      try {
        const files = await listDriveSpreadsheets(token, query);
        setDriveFiles(files);
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoadingDrive(false);
      }
    },
    [handleApiError]
  );

  const refreshInspection = useCallback(
    async (token: string, spreadsheetId: string) => {
      setBusyAction('inspect');
      setError(null);
      try {
        const info = await inspectSpreadsheet(token, spreadsheetId);
        setInspection(info);
      } catch (err) {
        handleApiError(err);
      } finally {
        setBusyAction(null);
      }
    },
    [handleApiError]
  );

  useEffect(() => {
    if (!googleAccessToken) return;
    if (connectionMeta?.spreadsheetId) {
      refreshInspection(googleAccessToken, connectionMeta.spreadsheetId);
    } else {
      loadDriveFiles(googleAccessToken, '');
    }
  }, [googleAccessToken, connectionMeta?.spreadsheetId, refreshInspection, loadDriveFiles]);

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    setError(null);
    try {
      const { user, accessToken } = await googleSignIn();
      onGoogleAuthSuccess(user, accessToken);
      setStatusMessage(`Connected to Google account ${user.email || user.displayName || ''}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked. Please try again.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleGoogleLogout = async () => {
    await googleSignOut();
    setInspection(null);
    setDriveFiles([]);
    onGoogleSignedOut();
  };

  // Option 1: Create Recommended Sheet (confirmed via dialog, then optionally populate)
  const handleConfirmCreateRecommendedSheet = async () => {
    if (!googleAccessToken) return;
    setConfirmCreateOpen(false);
    setBusyAction('create');
    setError(null);
    try {
      const created = await createRecommendedSpreadsheet(
        googleAccessToken,
        newSheetTitle.trim() || 'Piyush Bhatewara — Productivity & Deadline Hub'
      );
      const updated = await pushDashboardToSheet(
        googleAccessToken,
        created.spreadsheetId,
        state,
        achievements
      );
      setInspection(updated);
      onConnectSpreadsheet({
        spreadsheetId: updated.spreadsheetId,
        title: updated.title,
        spreadsheetUrl: updated.spreadsheetUrl,
        connectionMode: 'created',
        lastSyncedAt: new Date().toISOString(),
      });
      onSyncCompleted(new Date().toISOString());
      setStatusMessage(
        `Created "${updated.title}" in Google Drive and synced all 4 tabs.`
      );
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyAction(null);
    }
  };

  // Option 2: Connect by Sheet URL or ID
  const handleConnectByUrlOrId = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleAccessToken) return;
    const extractedId = extractSpreadsheetId(urlOrIdInput);
    if (!extractedId) {
      setError('Enter a valid Google Sheets URL or Spreadsheet ID.');
      return;
    }

    setBusyAction('url');
    setError(null);
    try {
      const info = await inspectSpreadsheet(googleAccessToken, extractedId);
      setInspection(info);
      onConnectSpreadsheet({
        spreadsheetId: info.spreadsheetId,
        title: info.title,
        spreadsheetUrl: info.spreadsheetUrl,
        connectionMode: 'url',
      });
      setUrlOrIdInput('');
      setStatusMessage(`Connected to spreadsheet "${info.title}".`);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyAction(null);
    }
  };

  // Option 3A: Select from listed Drive spreadsheets
  const handleSelectDriveFile = async (file: DriveSpreadsheetFile) => {
    if (!googleAccessToken) return;
    setBusyAction('drive-select');
    setError(null);
    try {
      const info = await inspectSpreadsheet(googleAccessToken, file.id);
      setInspection(info);
      onConnectSpreadsheet({
        spreadsheetId: info.spreadsheetId,
        title: info.title,
        spreadsheetUrl: info.spreadsheetUrl,
        connectionMode: 'drive',
      });
      setStatusMessage(`Connected to Google Drive sheet "${info.title}".`);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyAction(null);
    }
  };

  // Option 3B: Official Google Drive Picker widget
  const handleOpenPicker = async () => {
    if (!googleAccessToken) return;
    setBusyAction('picker');
    setError(null);
    try {
      const picked = await openGoogleDrivePicker(googleAccessToken);
      if (picked) {
        const info = await inspectSpreadsheet(googleAccessToken, picked.id);
        setInspection(info);
        onConnectSpreadsheet({
          spreadsheetId: info.spreadsheetId,
          title: info.title,
          spreadsheetUrl: info.spreadsheetUrl,
          connectionMode: 'drive',
        });
        setStatusMessage(`Selected "${info.title}" from Google Drive.`);
      }
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyAction(null);
    }
  };

  // Push Updates to Google Sheets (requires explicit confirmation modal)
  const handleConfirmPushToSheet = async () => {
    if (!googleAccessToken || !connectionMeta) return;
    setConfirmPushOpen(false);
    setBusyAction('push');
    setError(null);
    try {
      const updated = await pushDashboardToSheet(
        googleAccessToken,
        connectionMeta.spreadsheetId,
        state,
        achievements
      );
      setInspection(updated);
      const nowISO = new Date().toISOString();
      onSyncCompleted(nowISO);
      setStatusMessage(`Synced all 4 tabs to "${updated.title}".`);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyAction(null);
    }
  };

  // Pull from Google Sheets (fetches & previews first, then requires confirmation)
  const handlePreparePull = async () => {
    if (!googleAccessToken || !connectionMeta) return;
    setBusyAction('pull-preview');
    setError(null);
    try {
      const pulled = await pullDashboardFromSheet(
        googleAccessToken,
        connectionMeta.spreadsheetId
      );
      setPullPreview(pulled);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmPull = () => {
    if (!pullPreview) return;
    onApplyPulledData(pullPreview, pullMergeMode);
    onSyncCompleted(new Date().toISOString());
    setStatusMessage(
      `Imported ${pullPreview.counts.tasks} tasks, ${pullPreview.counts.deadlines} deadlines, ${pullPreview.counts.dailyStats} focus logs, and ${pullPreview.counts.customGoals} goals from Google Sheets.`
    );
    setPullPreview(null);
  };

  const safeSheetHref =
    connectionMeta?.spreadsheetUrl && connectionMeta.spreadsheetUrl.startsWith('https://')
      ? connectionMeta.spreadsheetUrl
      : null;

  const localCounts: Record<string, number> = {
    [SHEET_TABS.TASKS]: state.tasks.length,
    [SHEET_TABS.DEADLINES]: state.deadlines.length,
    [SHEET_TABS.FOCUS]: state.dailyStats.length,
    [SHEET_TABS.GOALS]: state.customGoals.length + achievements.length,
  };

  // Official Sign in with Google button (rendered whenever Google token is absent)
  if (!googleAccessToken || !googleUser) {
    return (
      <div className="space-y-6">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 max-w-2xl mx-auto">
          <div className="flex items-start gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 p-3 shrink-0">
              <FileSpreadsheet className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Connect Your Google Account for Two-Way Sheets Sync
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Sign in with Google to create a recommended productivity spreadsheet, link an existing Sheet by URL or ID, or browse spreadsheets directly in your Google Drive.
              </p>

              <ul className="mt-4 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                <li>· Syncs 4 structured tabs: Tasks &amp; Schedule, Deadlines &amp; Milestones, Daily Focus Stats, and Achievements &amp; Goals</li>
                <li>· Always asks for your confirmation before writing or overwriting spreadsheet data</li>
                <li>· Your Google session token stays strictly in memory for this session</li>
              </ul>

              {error && (
                <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="mt-6">
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={signingIn}
                  className="gsi-material-button inline-flex items-center gap-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 min-h-[44px] text-sm font-medium text-slate-800 dark:text-slate-100 shadow-xs hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-60"
                >
                  <div className="gsi-material-button-icon h-5 w-5 shrink-0">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {signingIn ? 'Connecting to Google...' : 'Sign in with Google'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Google Account Status Bar */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Google Workspace Connected
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {googleUser.displayName || 'Google User'} · {googleUser.email || 'Authorized Session'}
            {connectionMeta?.lastSyncedAt && (
              <>
                {' '}
                · Last synced{' '}
                <span className="font-mono tabular-nums">
                  {new Date(connectionMeta.lastSyncedAt).toLocaleTimeString()}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasUnsyncedChanges && connectionMeta && (
            <span className="text-xs font-medium text-amber-700 dark:text-amber-400 mr-2">
              Unsynced edits pending confirmation
            </span>
          )}
          <button
            type="button"
            onClick={handleGoogleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Disconnect Google</span>
          </button>
        </div>
      </section>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {statusMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-4 text-xs text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Active Connected Sheet Panel */}
      {connectionMeta && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="min-w-0">
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                <span>
                  {connectionMeta.connectionMode === 'created'
                    ? 'Created Recommended Sheet'
                    : connectionMeta.connectionMode === 'url'
                    ? 'Connected via Sheet URL / ID'
                    : 'Picked from Google Drive'}
                </span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">{connectionMeta.spreadsheetId}</span>
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                {inspection?.title || connectionMeta.title}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {safeSheetHref && (
                <a
                  href={safeSheetHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 min-h-[38px] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open Sheet</span>
                </a>
              )}

              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => refreshInspection(googleAccessToken, connectionMeta.spreadsheetId)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 min-h-[38px] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busyAction === 'inspect' ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>

              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={handlePreparePull}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 min-h-[38px] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
              >
                {busyAction === 'pull-preview' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <DownloadCloud className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                )}
                <span>Import from Sheet</span>
              </button>

              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => setConfirmPushOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 min-h-[38px] text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
              >
                {busyAction === 'push' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="h-3.5 w-3.5" />
                )}
                <span>Push Updates to Sheet</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onDisconnectSpreadsheet();
                  setInspection(null);
                }}
                aria-label="Unlink current spreadsheet"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 min-h-[38px] text-xs font-medium text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap"
              >
                <Unlink className="h-3.5 w-3.5" />
                <span>Change Sheet</span>
              </button>
            </div>
          </div>

          {/* 4-Tab Sync Matrix */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Spreadsheet Tab</th>
                  <th className="py-2.5 px-4 font-medium">Tab Status</th>
                  <th className="py-2.5 px-4 text-right font-medium">Sheet Rows</th>
                  <th className="py-2.5 pl-4 text-right font-medium">Dashboard Records</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(inspection?.tabStats || Object.values(SHEET_TABS).map((tabName) => ({ tabName, exists: false, rowCount: 0 }))).map(
                  (tab) => (
                    <tr key={tab.tabName}>
                      <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                        {tab.tabName}
                      </td>
                      <td
                        className={`py-3 px-4 font-medium ${
                          tab.exists
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {tab.exists ? 'Ready in sheet' : 'Will be created on Push'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {tab.rowCount}
                      </td>
                      <td className="py-3 pl-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 font-medium">
                        {localCounts[tab.tabName] ?? 0}
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Three Connection Options (Always visible when no sheet is linked, or collapsible below) */}
      <div>
        <div className="mb-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {connectionMeta ? 'Switch Spreadsheet Connection (3 Options)' : 'Choose How to Connect Your Google Sheet'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Create a recommended structured spreadsheet, link an existing URL or ID directly, or browse and pick from Google Drive
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          {/* Option 1: Create Recommended Sheet */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 mb-2">
                <PlusCircle className="h-4 w-4 shrink-0" />
                <span className="text-xs font-semibold">Recommended Option</span>
              </div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                1. Create Recommended Sheet
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Automatically creates a new spreadsheet in your Google Drive with all 4 structured tabs, frozen header rows, and synced dashboard records.
              </p>

              <div className="mt-4">
                <label
                  htmlFor="new-sheet-title"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  New Spreadsheet Name
                </label>
                <input
                  id="new-sheet-title"
                  type="text"
                  value={newSheetTitle}
                  onChange={(e) => setNewSheetTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => setConfirmCreateOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {busyAction === 'create' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <PlusCircle className="h-4 w-4" />
              )}
              <span>Create Recommended Sheet</span>
            </button>
          </section>

          {/* Option 2: Connect by Sheet URL or ID */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
            <form onSubmit={handleConnectByUrlOrId} className="flex flex-col justify-between h-full gap-4">
              <div>
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 mb-2">
                  <Link2 className="h-4 w-4 shrink-0" />
                  <span className="text-xs font-semibold">Direct Spreadsheet Target</span>
                </div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  2. Connect via Sheet URL or ID
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Paste any Google Sheet link or Spreadsheet ID. All sync reads and writes will go exclusively to that spreadsheet ID.
                </p>

                <div className="mt-4">
                  <label
                    htmlFor="sheet-url-input"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Google Sheet URL or ID
                  </label>
                  <input
                    id="sheet-url-input"
                    type="text"
                    value={urlOrIdInput}
                    onChange={(e) => setUrlOrIdInput(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={Boolean(busyAction) || !urlOrIdInput.trim()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-slate-800 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors"
              >
                {busyAction === 'url' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Link2 className="h-4 w-4" />
                )}
                <span>Connect Sheet ID</span>
              </button>
            </form>
          </section>

          {/* Option 3: Browse & Pick from Google Drive */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 mb-2">
                <FolderSearch className="h-4 w-4 shrink-0" />
                <span className="text-xs font-semibold">Google Drive Browser</span>
              </div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                3. Pick from Google Drive
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Browse spreadsheets in your Google Drive or launch the Google Drive Picker to select a file directly.
              </p>

              <div className="mt-3 flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="search"
                    value={driveSearch}
                    onChange={(e) => setDriveSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        loadDriveFiles(googleAccessToken, driveSearch);
                      }
                    }}
                    placeholder="Filter Drive sheets..."
                    aria-label="Filter Google Drive spreadsheets"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-8 pr-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => loadDriveFiles(googleAccessToken, driveSearch)}
                  disabled={loadingDrive}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {loadingDrive ? '...' : 'Search'}
                </button>
              </div>

              <div className="mt-3 max-h-36 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-lg">
                {loadingDrive ? (
                  <p className="p-3 text-xs text-slate-500 text-center">Loading Drive sheets...</p>
                ) : driveFiles.length === 0 ? (
                  <p className="p-3 text-xs text-slate-500 text-center">
                    No spreadsheets listed yet. Click Search or use Google Drive Picker.
                  </p>
                ) : (
                  driveFiles.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-slate-800 dark:text-slate-200">
                          {file.name}
                        </p>
                        {file.modifiedTime && (
                          <p className="text-[11px] font-mono tabular-nums text-slate-400">
                            {new Date(file.modifiedTime).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectDriveFile(file)}
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                      >
                        Select
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={handleOpenPicker}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors"
            >
              {busyAction === 'picker' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FolderSearch className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>Open Google Drive Picker</span>
            </button>
          </section>
        </div>
      </div>

      {/* Confirmation Dialog 1: Create Recommended Sheet */}
      {confirmCreateOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-create-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-lg">
            <h3
              id="confirm-create-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Create &amp; Populate New Google Sheet?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              This will create <strong className="text-slate-900 dark:text-slate-100">&ldquo;{newSheetTitle.trim() || 'Piyush Bhatewara — Productivity & Deadline Hub'}&rdquo;</strong> in your Google Drive with 4 tabs and write your current dashboard records:
            </p>
            <ul className="mt-3 space-y-1 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 rounded-lg p-3">
              <li>· {SHEET_TABS.TASKS}: {state.tasks.length} rows</li>
              <li>· {SHEET_TABS.DEADLINES}: {state.deadlines.length} rows</li>
              <li>· {SHEET_TABS.FOCUS}: {state.dailyStats.length} rows</li>
              <li>· {SHEET_TABS.GOALS}: {state.customGoals.length + achievements.length} rows</li>
            </ul>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmCreateOpen(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmCreateRecommendedSheet}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Confirm &amp; Create Sheet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog 2: Push Updates to Google Sheets (MANDATORY per skill) */}
      {confirmPushOpen && connectionMeta && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-push-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-lg">
            <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 mb-1">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span className="text-xs font-semibold">Confirm Spreadsheet Update</span>
            </div>
            <h3
              id="confirm-push-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Update &ldquo;{inspection?.title || connectionMeta.title}&rdquo;?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              This will update the 4 dashboard tabs inside spreadsheet{' '}
              <span className="font-mono text-slate-800 dark:text-slate-200">
                {connectionMeta.spreadsheetId}
              </span>{' '}
              with your latest local records (creating any missing tabs if needed):
            </p>
            <ul className="mt-3 space-y-1 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 rounded-lg p-3">
              <li>· {SHEET_TABS.TASKS}: {state.tasks.length} tasks</li>
              <li>· {SHEET_TABS.DEADLINES}: {state.deadlines.length} deadlines</li>
              <li>· {SHEET_TABS.FOCUS}: {state.dailyStats.length} daily stats</li>
              <li>· {SHEET_TABS.GOALS}: {state.customGoals.length + achievements.length} goals &amp; milestones</li>
            </ul>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmPushOpen(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmPushToSheet}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Confirm Sync to Sheet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog 3: Pull / Import Preview from Google Sheets */}
      {pullPreview && connectionMeta && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-pull-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-lg">
            <h3
              id="confirm-pull-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Import Data from Google Sheet?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Read the following records from{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {inspection?.title || connectionMeta.title}
              </strong>
              :
            </p>
            <ul className="mt-3 space-y-1 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 rounded-lg p-3">
              <li>· Tasks &amp; Schedule: {pullPreview.counts.tasks}</li>
              <li>· Deadlines &amp; Milestones: {pullPreview.counts.deadlines}</li>
              <li>· Daily Focus Stats: {pullPreview.counts.dailyStats}</li>
              <li>· Custom Goals: {pullPreview.counts.customGoals}</li>
            </ul>

            <div className="mt-4 space-y-2">
              <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="radio"
                  name="pull-mode"
                  checked={pullMergeMode === 'merge'}
                  onChange={() => setPullMergeMode('merge')}
                  className="mt-0.5"
                />
                <span>
                  <strong>Merge by ID (Recommended)</strong> — Updates matching IDs and adds new sheet rows without deleting local-only items.
                </span>
              </label>
              <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="radio"
                  name="pull-mode"
                  checked={pullMergeMode === 'replace'}
                  onChange={() => setPullMergeMode('replace')}
                  className="mt-0.5"
                />
                <span>
                  <strong>Replace Local Workspace</strong> — Replaces local records with the exact rows from Google Sheets.
                </span>
              </label>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPullPreview(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmPull}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Confirm Import
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
