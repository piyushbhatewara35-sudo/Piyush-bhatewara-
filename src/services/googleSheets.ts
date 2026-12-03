import {
  AchievementComputed,
  CustomGoal,
  DailyProductivityStat,
  DashboardState,
  DeadlineItem,
  DeadlineMilestone,
  SheetTabStats,
  TaskCategory,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '../types/dashboard';

export const SHEET_TABS = {
  TASKS: 'Tasks & Schedule',
  DEADLINES: 'Deadlines & Milestones',
  FOCUS: 'Daily Focus Stats',
  GOALS: 'Achievements & Goals',
} as const;

export const ALL_SYNC_TAB_NAMES = [
  SHEET_TABS.TASKS,
  SHEET_TABS.DEADLINES,
  SHEET_TABS.FOCUS,
  SHEET_TABS.GOALS,
];

export class GoogleAuthExpiredError extends Error {
  constructor(message = 'Your Google session expired. Please reconnect with Google to continue.') {
    super(message);
    this.name = 'GoogleAuthExpiredError';
  }
}

export interface DriveSpreadsheetFile {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface SpreadsheetInspection {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  existingTabs: string[];
  tabStats: SheetTabStats[];
}

export interface PulledSheetData {
  tasks: TaskItem[];
  deadlines: DeadlineItem[];
  dailyStats: DailyProductivityStat[];
  customGoals: CustomGoal[];
  counts: {
    tasks: number;
    deadlines: number;
    dailyStats: number;
    customGoals: number;
  };
}

export function extractSpreadsheetId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }

  if (/^[a-zA-Z0-9-_]{15,120}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

async function googleFetch(url: string, accessToken: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new GoogleAuthExpiredError();
  }

  if (!res.ok) {
    let errMsg = `Google API request failed (${res.status})`;
    try {
      const json = await res.json();
      if (json?.error?.message) {
        errMsg = json.error.message;
      }
    } catch {
      // keep generic error
    }
    if (res.status === 403 && errMsg.toLowerCase().includes('insufficient')) {
      throw new GoogleAuthExpiredError(
        'Missing Google Sheets/Drive permissions. Please reconnect with Google and approve access.'
      );
    }
    throw new Error(errMsg);
  }

  return res;
}

export async function listDriveSpreadsheets(
  accessToken: string,
  searchTerm: string = ''
): Promise<DriveSpreadsheetFile[]> {
  const safeSearch = searchTerm.trim().replace(/['\\]/g, '');
  const qParts = [
    "mimeType='application/vnd.google-apps.spreadsheet'",
    'trashed=false',
  ];
  if (safeSearch) {
    qParts.push(`name contains '${safeSearch}'`);
  }

  const params = new URLSearchParams({
    q: qParts.join(' and '),
    fields: 'files(id,name,modifiedTime,webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: '25',
  });

  const res = await googleFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  const data = await res.json();
  return Array.isArray(data.files) ? data.files : [];
}

let gapiLoaderPromise: Promise<void> | null = null;

function ensureGooglePickerLoaded(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Picker requires a browser window.'));
  }

  const w = window as unknown as {
    gapi?: { load: (api: string, cb: () => void) => void };
    google?: { picker?: unknown };
  };

  if (w.google?.picker) {
    return Promise.resolve();
  }

  if (!gapiLoaderPromise) {
    gapiLoaderPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://apis.google.com/js/api.js';
      script.async = true;
      script.onload = () => {
        const loadedGapi = (window as unknown as { gapi?: { load: (api: string, opts: { callback: () => void; onerror: () => void }) => void } }).gapi;
        if (!loadedGapi) {
          reject(new Error('Google API loader did not initialize.'));
          return;
        }
        loadedGapi.load('picker', {
          callback: () => resolve(),
          onerror: () => reject(new Error('Failed to load Google Picker.')),
        });
      };
      script.onerror = () => reject(new Error('Failed to load Google API script.'));
      document.head.appendChild(script);
    });
  }

  return gapiLoaderPromise;
}

export async function openGoogleDrivePicker(
  accessToken: string
): Promise<{ id: string; name: string; url?: string } | null> {
  await ensureGooglePickerLoaded();

  const w = window as unknown as {
    google: {
      picker: {
        PickerBuilder: new () => {
          addView: (view: unknown) => unknown;
          setOAuthToken: (token: string) => unknown;
          setCallback: (cb: (data: { action: string; docs?: Array<{ id: string; name: string; url?: string }> }) => void) => unknown;
          setOrigin: (origin: string) => unknown;
          setTitle: (title: string) => unknown;
          build: () => { setVisible: (visible: boolean) => void };
        };
        DocsView: new (viewId: unknown) => {
          setIncludeFolders: (include: boolean) => unknown;
          setMimeTypes: (mimeTypes: string) => unknown;
        };
        ViewId: { SPREADSHEETS: unknown; DOCS: unknown };
        Action: { PICKED: string; CANCEL: string };
      };
    };
  };

  return new Promise((resolve) => {
    const pickerOrigin =
      window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0
        ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
        : window.location.origin;

    const docsView = new w.google.picker.DocsView(w.google.picker.ViewId.SPREADSHEETS);
    docsView.setIncludeFolders(true);
    docsView.setMimeTypes('application/vnd.google-apps.spreadsheet');

    const builder = new w.google.picker.PickerBuilder() as {
      addView: (v: unknown) => typeof builder;
      setOAuthToken: (t: string) => typeof builder;
      setCallback: (cb: (data: { action: string; docs?: Array<{ id: string; name: string; url?: string }> }) => void) => typeof builder;
      setOrigin: (o: string) => typeof builder;
      setTitle: (t: string) => typeof builder;
      build: () => { setVisible: (visible: boolean) => void };
    };

    const picker = builder
      .addView(docsView)
      .setOAuthToken(accessToken)
      .setOrigin(pickerOrigin)
      .setTitle('Select a Google Sheet for Piyush Bhatewara Hub')
      .setCallback((data) => {
        if (data.action === w.google.picker.Action.PICKED && data.docs?.[0]) {
          const picked = data.docs[0];
          resolve({ id: picked.id, name: picked.name, url: picked.url });
        } else if (data.action === w.google.picker.Action.CANCEL) {
          resolve(null);
        }
      })
      .build();

    picker.setVisible(true);
  });
}

export async function inspectSpreadsheet(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetInspection> {
  const metaParams = new URLSearchParams({
    fields: 'spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)',
  });

  const metaRes = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?${metaParams.toString()}`,
    accessToken
  );
  const meta = await metaRes.json();

  const existingTabs: string[] = Array.isArray(meta.sheets)
    ? meta.sheets
        .map((s: { properties?: { title?: string } }) => s.properties?.title)
        .filter((t: unknown): t is string => typeof t === 'string')
    : [];

  const matchedTabs = ALL_SYNC_TAB_NAMES.filter((tab) => existingTabs.includes(tab));
  const rowCounts = new Map<string, number>();

  if (matchedTabs.length > 0) {
    const batchParams = new URLSearchParams();
    matchedTabs.forEach((tab) => batchParams.append('ranges', `'${tab}'!A1:A1000`));
    const valRes = await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchGet?${batchParams.toString()}`,
      accessToken
    );
    const valData = await valRes.json();
    const ranges = Array.isArray(valData.valueRanges) ? valData.valueRanges : [];
    matchedTabs.forEach((tab, idx) => {
      const values = ranges[idx]?.values;
      const count = Array.isArray(values) ? Math.max(0, values.length - 1) : 0;
      rowCounts.set(tab, count);
    });
  }

  return {
    spreadsheetId: meta.spreadsheetId || spreadsheetId,
    title: meta.properties?.title || 'Untitled Spreadsheet',
    spreadsheetUrl:
      meta.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    existingTabs,
    tabStats: ALL_SYNC_TAB_NAMES.map((tabName) => ({
      tabName,
      exists: existingTabs.includes(tabName),
      rowCount: rowCounts.get(tabName) ?? 0,
    })),
  };
}

export async function createRecommendedSpreadsheet(
  accessToken: string,
  title: string = 'Piyush Bhatewara — Productivity & Deadline Hub'
): Promise<SpreadsheetInspection> {
  const res = await googleFetch('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: ALL_SYNC_TAB_NAMES.map((tabTitle, index) => ({
        properties: {
          title: tabTitle,
          index,
          gridProperties: { frozenRowCount: 1 },
        },
      })),
    }),
  });

  const created = await res.json();
  const spreadsheetId = created.spreadsheetId as string;

  const sheetIds: number[] = Array.isArray(created.sheets)
    ? created.sheets.map((s: { properties?: { sheetId?: number } }) => s.properties?.sheetId).filter((id: unknown): id is number => typeof id === 'number')
    : [];

  if (sheetIds.length > 0) {
    await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: sheetIds.map((sheetId) => ({
            repeatCell: {
              range: { sheetId, startRowIndex: 0, endRowIndex: 1 },
              cell: {
                userEnteredFormat: {
                  backgroundColor: { red: 0.94, green: 0.96, blue: 0.99 },
                  textFormat: { bold: true },
                },
              },
              fields: 'userEnteredFormat(backgroundColor,textFormat)',
            },
          })),
        }),
      }
    );
  }

  return inspectSpreadsheet(accessToken, spreadsheetId);
}

function buildSheetValuesPayload(state: DashboardState, achievements: AchievementComputed[]) {
  const tasksRows: string[][] = [
    [
      'ID',
      'Title',
      'Category',
      'Priority',
      'Status',
      'Due Date',
      'Scheduled Time',
      'Est. Minutes',
      'Logged Minutes',
      'Notes',
      'Created At',
      'Completed At',
    ],
    ...state.tasks.map((t) => [
      t.id,
      t.title,
      t.category,
      t.priority,
      t.status,
      t.dueDate,
      t.scheduledTime || '',
      String(t.estimatedMinutes),
      String(t.loggedMinutes),
      t.notes || '',
      t.createdAt,
      t.completedAt || '',
    ]),
  ];

  const deadlinesRows: string[][] = [
    [
      'ID',
      'Title',
      'Category',
      'Due At',
      'Cracked',
      'Cracked At',
      'Milestones JSON',
      'Description',
    ],
    ...state.deadlines.map((d) => [
      d.id,
      d.title,
      d.category,
      d.dueAt,
      d.cracked ? 'TRUE' : 'FALSE',
      d.crackedAt || '',
      JSON.stringify(d.milestones || []),
      d.description || '',
    ]),
  ];

  const focusRows: string[][] = [
    ['Date', 'Focus Minutes', 'Focus Hours', 'Tasks Completed', 'Deadlines Cracked'],
    ...state.dailyStats.map((s) => [
      s.date,
      String(s.focusMinutes),
      (s.focusMinutes / 60).toFixed(2),
      String(s.tasksCompleted),
      String(s.deadlinesCracked),
    ]),
  ];

  const goalsAndAchievementsRows: string[][] = [
    [
      'Type',
      'ID',
      'Title',
      'Category / Tier',
      'Current',
      'Target',
      'Unit',
      'Progress %',
      'Completed',
      'Target Date',
    ],
    ...state.customGoals.map((g) => [
      'Goal',
      g.id,
      g.title,
      g.category,
      String(g.currentValue),
      String(g.targetValue),
      g.unit,
      String(Math.min(100, Math.round((g.currentValue / g.targetValue) * 100))),
      g.completed ? 'TRUE' : 'FALSE',
      g.targetDate,
    ]),
    ...achievements.map((a) => [
      'Achievement',
      a.id,
      a.title,
      a.tier,
      String(a.current),
      String(a.target),
      a.unit,
      String(a.progressPercent),
      a.unlocked ? 'TRUE' : 'FALSE',
      '',
    ]),
  ];

  return {
    [SHEET_TABS.TASKS]: tasksRows,
    [SHEET_TABS.DEADLINES]: deadlinesRows,
    [SHEET_TABS.FOCUS]: focusRows,
    [SHEET_TABS.GOALS]: goalsAndAchievementsRows,
  };
}

export async function pushDashboardToSheet(
  accessToken: string,
  spreadsheetId: string,
  state: DashboardState,
  achievements: AchievementComputed[]
): Promise<SpreadsheetInspection> {
  const inspection = await inspectSpreadsheet(accessToken, spreadsheetId);
  const missingTabs = ALL_SYNC_TAB_NAMES.filter(
    (tab) => !inspection.existingTabs.includes(tab)
  );

  if (missingTabs.length > 0) {
    await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: missingTabs.map((title) => ({
            addSheet: {
              properties: {
                title,
                gridProperties: { frozenRowCount: 1 },
              },
            },
          })),
        }),
      }
    );
  }

  // Clear all 4 tabs first so removed records don't linger
  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: ALL_SYNC_TAB_NAMES.map((tab) => `'${tab}'!A1:Z2000`),
      }),
    }
  );

  const payloadByTab = buildSheetValuesPayload(state, achievements);

  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: ALL_SYNC_TAB_NAMES.map((tab) => ({
          range: `'${tab}'!A1`,
          majorDimension: 'ROWS',
          values: payloadByTab[tab],
        })),
      }),
    }
  );

  return inspectSpreadsheet(accessToken, spreadsheetId);
}

function parseCategory(raw: string | undefined): TaskCategory {
  const list = Object.values(TaskCategory);
  return (
    list.find((c) => c.toLowerCase() === (raw || '').trim().toLowerCase()) ||
    TaskCategory.DeepWork
  );
}

function parsePriority(raw: string | undefined): TaskPriority {
  const list = Object.values(TaskPriority);
  return (
    list.find((p) => p.toLowerCase() === (raw || '').trim().toLowerCase()) ||
    TaskPriority.Medium
  );
}

function parseStatus(raw: string | undefined): TaskStatus {
  const list = Object.values(TaskStatus);
  return (
    list.find((s) => s.toLowerCase() === (raw || '').trim().toLowerCase()) ||
    TaskStatus.Todo
  );
}

function parseBool(raw: string | undefined): boolean {
  const normalized = (raw || '').trim().toUpperCase();
  return normalized === 'TRUE' || normalized === 'YES' || normalized === '1';
}

export async function pullDashboardFromSheet(
  accessToken: string,
  spreadsheetId: string
): Promise<PulledSheetData> {
  const inspection = await inspectSpreadsheet(accessToken, spreadsheetId);
  const existingSyncTabs = ALL_SYNC_TAB_NAMES.filter((tab) =>
    inspection.existingTabs.includes(tab)
  );

  if (existingSyncTabs.length === 0) {
    return {
      tasks: [],
      deadlines: [],
      dailyStats: [],
      customGoals: [],
      counts: { tasks: 0, deadlines: 0, dailyStats: 0, customGoals: 0 },
    };
  }

  const batchParams = new URLSearchParams();
  existingSyncTabs.forEach((tab) => batchParams.append('ranges', `'${tab}'!A1:Z2000`));

  const res = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchGet?${batchParams.toString()}`,
    accessToken
  );
  const data = await res.json();
  const valueRanges = Array.isArray(data.valueRanges) ? data.valueRanges : [];

  const rowsByTab = new Map<string, string[][]>();
  existingSyncTabs.forEach((tab, idx) => {
    const vals = valueRanges[idx]?.values;
    rowsByTab.set(tab, Array.isArray(vals) ? vals : []);
  });

  // Parse Tasks
  const taskRows = (rowsByTab.get(SHEET_TABS.TASKS) || []).slice(1);
  const tasks: TaskItem[] = taskRows
    .filter((r) => Boolean(r[1]?.trim()))
    .map((r, idx) => ({
      id: r[0]?.trim() || `t-sheet-${Date.now()}-${idx}`,
      title: r[1].trim(),
      category: parseCategory(r[2]),
      priority: parsePriority(r[3]),
      status: parseStatus(r[4]),
      dueDate: /^\d{4}-\d{2}-\d{2}$/.test((r[5] || '').trim())
        ? r[5].trim()
        : new Date().toISOString().slice(0, 10),
      scheduledTime: /^\d{2}:\d{2}$/.test((r[6] || '').trim()) ? r[6].trim() : undefined,
      estimatedMinutes: Math.max(5, Number(r[7]) || 30),
      loggedMinutes: Math.max(0, Number(r[8]) || 0),
      notes: r[9]?.trim() || undefined,
      createdAt: r[10]?.trim() || new Date().toISOString(),
      completedAt: r[11]?.trim() || undefined,
    }));

  // Parse Deadlines
  const deadlineRows = (rowsByTab.get(SHEET_TABS.DEADLINES) || []).slice(1);
  const deadlines: DeadlineItem[] = deadlineRows
    .filter((r) => Boolean(r[1]?.trim()))
    .map((r, idx) => {
      let milestones: DeadlineMilestone[] = [];
      if (r[6]?.trim()) {
        try {
          const parsed = JSON.parse(r[6]);
          if (Array.isArray(parsed)) {
            milestones = parsed.filter(
              (m): m is DeadlineMilestone =>
                Boolean(m) && typeof m.title === 'string' && typeof m.completed === 'boolean'
            );
          }
        } catch {
          milestones = [];
        }
      }
      return {
        id: r[0]?.trim() || `d-sheet-${Date.now()}-${idx}`,
        title: r[1].trim(),
        category: parseCategory(r[2]),
        dueAt: r[3]?.trim() || new Date().toISOString().slice(0, 16),
        cracked: parseBool(r[4]),
        crackedAt: r[5]?.trim() || undefined,
        milestones,
        description: r[7]?.trim() || '',
      };
    });

  // Parse Daily Focus Stats
  const focusRows = (rowsByTab.get(SHEET_TABS.FOCUS) || []).slice(1);
  const dailyStats: DailyProductivityStat[] = focusRows
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test((r[0] || '').trim()))
    .map((r) => ({
      date: r[0].trim(),
      focusMinutes: Math.max(0, Math.round(Number(r[1]) || 0)),
      tasksCompleted: Math.max(0, Math.round(Number(r[3]) || 0)),
      deadlinesCracked: Math.max(0, Math.round(Number(r[4]) || 0)),
    }));

  // Parse Custom Goals (ignore read-only Achievement rows when importing goals)
  const goalRows = (rowsByTab.get(SHEET_TABS.GOALS) || []).slice(1);
  const customGoals: CustomGoal[] = goalRows
    .filter((r) => (r[0] || '').trim().toLowerCase() !== 'achievement' && Boolean(r[2]?.trim()))
    .map((r, idx) => {
      const targetValue = Math.max(1, Number(r[5]) || 1);
      const currentValue = Math.max(0, Math.min(targetValue, Number(r[4]) || 0));
      return {
        id: r[1]?.trim() || `g-sheet-${Date.now()}-${idx}`,
        title: r[2].trim(),
        category: parseCategory(r[3]),
        currentValue,
        targetValue,
        unit: r[6]?.trim() || 'units',
        completed: parseBool(r[8]) || currentValue >= targetValue,
        targetDate: /^\d{4}-\d{2}-\d{2}$/.test((r[9] || '').trim())
          ? r[9].trim()
          : new Date().toISOString().slice(0, 10),
      };
    });

  return {
    tasks,
    deadlines,
    dailyStats,
    customGoals,
    counts: {
      tasks: tasks.length,
      deadlines: deadlines.length,
      dailyStats: dailyStats.length,
      customGoals: customGoals.length,
    },
  };
}
