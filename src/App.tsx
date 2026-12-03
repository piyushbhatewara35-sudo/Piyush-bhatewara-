import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AuthUser,
  AutoPlanTask,
  CustomGoal,
  DailyProductivityStat,
  DashboardState,
  DeadlineItem,
  DeadlineNotification,
  NavSection,
  SheetConnectionMeta,
  TaskCategory,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from './types/dashboard';
import { createSeedState } from './data/seedData';
import { computeAchievements, computeStreak } from './utils/achievements';
import { getDeadlineCountdown, getTodayISO } from './utils/dateUtils';
import { playAlertChime } from './utils/sound';
import { clearGoogleAccessToken, initGoogleAuth } from './services/googleAuth';
import { PulledSheetData } from './services/googleSheets';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { OverviewView } from './components/OverviewView';
import { TasksScheduleView } from './components/TasksScheduleView';
import { DeadlinesView } from './components/DeadlinesView';
import { ProductivityAnalysisView } from './components/ProductivityAnalysisView';
import { AchievementsView } from './components/AchievementsView';
import { AiAssistantView } from './components/AiAssistantView';
import { CodeRunnerView } from './components/CodeRunnerView';
import { GoogleSheetsSyncView } from './components/GoogleSheetsSyncView';
import { MobileLoginScreen } from './components/MobileLoginScreen';
import { DeadlineModal, GoalModal, TaskModal } from './components/Modals';

const STORAGE_KEY_PREFIX = 'piyush_bhatewara_dashboard_v2_';
const SHEET_META_PREFIX = 'piyush_bhatewara_sheet_meta_v1_';

function loadSheetMetaForPhone(phone: string): SheetConnectionMeta | null {
  try {
    const raw = localStorage.getItem(`${SHEET_META_PREFIX}${phone}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SheetConnectionMeta;
    if (parsed && typeof parsed.spreadsheetId === 'string') return parsed;
  } catch {
    // Ignore storage errors
  }
  return null;
}

function loadStateForPhone(phone: string): DashboardState {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${phone}`);
    if (raw) {
      const parsed = JSON.parse(raw) as DashboardState;
      if (parsed && Array.isArray(parsed.tasks) && Array.isArray(parsed.deadlines)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to seed state if storage is unavailable
  }
  return createSeedState();
}

function ensureTodayInStats(stats: DailyProductivityStat[]): DailyProductivityStat[] {
  const today = getTodayISO();
  if (stats.some((s) => s.date === today)) return stats;
  return [
    ...stats,
    {
      date: today,
      focusMinutes: 0,
      tasksCompleted: 0,
      deadlinesCracked: 0,
    },
  ];
}

export default function App() {
  // Bearer token held strictly in JS/React memory
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  // Google Workspace OAuth access token held strictly in memory
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [sheetConnection, setSheetConnection] = useState<SheetConnectionMeta | null>(null);
  const [hasUnsyncedChanges, setHasUnsyncedChanges] = useState<boolean>(false);

  const [state, setState] = useState<DashboardState>(() => {
    const seed = createSeedState();
    return { ...seed, dailyStats: ensureTodayInStats(seed.dailyStats) };
  });

  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Automatic Deadline Notifications & Alert Preferences
  const [notifications, setNotifications] = useState<DeadlineNotification[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [browserAlertsEnabled, setBrowserAlertsEnabled] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return window.Notification.permission === 'granted';
    }
    return false;
  });
  const firedAlertKeysRef = useRef<Set<string>>(new Set());

  // Modal states
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [defaultScheduledTime, setDefaultScheduledTime] = useState<string | undefined>(undefined);

  const [deadlineModalOpen, setDeadlineModalOpen] = useState(false);
  const [editingDeadline, setEditingDeadline] = useState<DeadlineItem | null>(null);

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3800);
    return () => window.clearTimeout(t);
  }, [notice]);

  // Persist workspace & sheet metadata per authenticated mobile number (no tokens stored)
  useEffect(() => {
    if (!user) return;
    try {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}${user.phone}`, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state, user]);

  useEffect(() => {
    if (!user) return;
    try {
      if (sheetConnection) {
        localStorage.setItem(
          `${SHEET_META_PREFIX}${user.phone}`,
          JSON.stringify(sheetConnection)
        );
      } else {
        localStorage.removeItem(`${SHEET_META_PREFIX}${user.phone}`);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [sheetConnection, user]);

  // Initialize Firebase Google Auth state listener
  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (gUser, token) => {
        setGoogleUser(gUser);
        setGoogleAccessToken(token);
      },
      () => {
        setGoogleUser(null);
        setGoogleAccessToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
  }, [state.theme]);

  // Automatic Deadline Notification Watcher
  useEffect(() => {
    if (!user) return;

    const evaluateDeadlines = () => {
      const nowMs = Date.now();
      const newAlerts: DeadlineNotification[] = [];

      state.deadlines.forEach((d) => {
        if (d.cracked) return;
        const cd = getDeadlineCountdown(d.dueAt, false, undefined, nowMs);
        let thresholdKey: string | null = null;
        let level: DeadlineNotification['level'] = 'info';
        let message = '';

        if (cd.hoursRemaining <= 0) {
          thresholdKey = `${d.id}:overdue`;
          level = 'overdue';
          message = `${d.title} is overdue (${cd.label}).`;
        } else if (cd.hoursRemaining <= 0.25) {
          thresholdKey = `${d.id}:15m`;
          level = 'critical';
          message = `${d.title} cutoff in under 15 minutes (${cd.liveClock}).`;
        } else if (cd.hoursRemaining <= 1) {
          thresholdKey = `${d.id}:1h`;
          level = 'critical';
          message = `${d.title} cutoff in under 1 hour (${cd.liveClock}).`;
        } else if (cd.hoursRemaining <= 24) {
          thresholdKey = `${d.id}:24h`;
          level = 'warning';
          message = `${d.title} is due within 24 hours (${cd.label}).`;
        }

        if (thresholdKey && !firedAlertKeysRef.current.has(thresholdKey)) {
          firedAlertKeysRef.current.add(thresholdKey);
          newAlerts.push({
            id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            deadlineId: d.id,
            title: level === 'overdue' ? 'Deadline Overdue' : 'Deadline Cutoff Alert',
            message,
            level,
            createdAt: new Date().toISOString(),
            read: false,
          });
        }
      });

      if (newAlerts.length > 0) {
        setNotifications((prev) => [...newAlerts, ...prev].slice(0, 25));
        showNotice(newAlerts[0].message);
        if (soundEnabled) {
          playAlertChime('deadline');
        }
        if (
          browserAlertsEnabled &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          window.Notification.permission === 'granted'
        ) {
          newAlerts.slice(0, 2).forEach((alert) => {
            try {
              new window.Notification(alert.title, { body: alert.message });
            } catch {
              // Ignore browser notification restrictions
            }
          });
        }
      }
    };

    evaluateDeadlines();
    const intervalId = window.setInterval(evaluateDeadlines, 15000);
    return () => window.clearInterval(intervalId);
  }, [user, state.deadlines, soundEnabled, browserAlertsEnabled, showNotice]);

  const handleAuthenticated = (token: string, authedUser: AuthUser) => {
    const loaded = loadStateForPhone(authedUser.phone);
    setState({ ...loaded, dailyStats: ensureTodayInStats(loaded.dailyStats) });
    setSheetConnection(loadSheetMetaForPhone(authedUser.phone));
    setHasUnsyncedChanges(false);
    firedAlertKeysRef.current.clear();
    setNotifications([]);
    setAuthToken(token);
    setUser(authedUser);
    showNotice(`Signed in as ${authedUser.name} (${authedUser.phone})`);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setActiveSection('overview');
  };

  const handleRequestBrowserAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showNotice('Browser notifications are not supported in this frame; in-app alerts stay active.');
      return;
    }
    try {
      const perm = await window.Notification.requestPermission();
      const granted = perm === 'granted';
      setBrowserAlertsEnabled(granted);
      showNotice(
        granted
          ? 'Browser push notifications enabled for deadlines'
          : 'In-app deadline alerts remain active'
      );
    } catch {
      showNotice('In-app deadline alerts remain active');
    }
  };

  const streakDays = useMemo(() => computeStreak(state), [state]);
  const achievements = useMemo(() => computeAchievements(state), [state]);

  const openDeadlinesCount = useMemo(
    () => state.deadlines.filter((d) => !d.cracked).length,
    [state.deadlines]
  );

  const pendingTasksCount = useMemo(
    () => state.tasks.filter((t) => t.status !== TaskStatus.Completed).length,
    [state.tasks]
  );

  const crackedDeadlinesCount = useMemo(
    () => state.deadlines.filter((d) => d.cracked).length,
    [state.deadlines]
  );

  // Handlers
  const handleToggleTheme = () => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'light' ? 'dark' : 'light',
    }));
  };

  const handleToggleTaskStatus = (taskId: string) => {
    const today = getTodayISO();
    setState((prev) => {
      let deltaCompleted = 0;
      const updatedTasks = prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        const wasDone = t.status === TaskStatus.Completed;
        deltaCompleted = wasDone ? -1 : 1;
        return {
          ...t,
          status: wasDone ? TaskStatus.Todo : TaskStatus.Completed,
          completedAt: wasDone ? undefined : new Date().toISOString(),
        };
      });

      const stats = ensureTodayInStats(prev.dailyStats).map((s) =>
        s.date === today
          ? { ...s, tasksCompleted: Math.max(0, s.tasksCompleted + deltaCompleted) }
          : s
      );

      return { ...prev, tasks: updatedTasks, dailyStats: stats };
    });
    setHasUnsyncedChanges(true);
  };

  const handleQuickAddTask = (
    title: string,
    category: TaskCategory = TaskCategory.DeepWork,
    estimatedMinutes: number = 45
  ) => {
    const newTask: TaskItem = {
      id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title,
      category,
      priority: TaskPriority.Medium,
      status: TaskStatus.Todo,
      dueDate: getTodayISO(),
      estimatedMinutes,
      loggedMinutes: 0,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      tasks: [newTask, ...prev.tasks],
    }));
    setHasUnsyncedChanges(true);
    showNotice('Added task to today’s schedule');
  };

  const handleApplyPlannedTasks = (planned: AutoPlanTask[]) => {
    const today = getTodayISO();
    const validCategories = Object.values(TaskCategory);
    const validPriorities = Object.values(TaskPriority);

    const newTasks: TaskItem[] = planned.map((p, idx) => ({
      id: `t-ai-${Date.now()}-${idx}`,
      title: p.title,
      notes: p.notes,
      category:
        validCategories.find((c) => c.toLowerCase() === (p.category || '').toLowerCase()) ||
        TaskCategory.DeepWork,
      priority:
        validPriorities.find((pr) => pr.toLowerCase() === (p.priority || '').toLowerCase()) ||
        TaskPriority.Medium,
      status: TaskStatus.Todo,
      dueDate: today,
      scheduledTime: /^\d{2}:\d{2}$/.test(p.scheduledTime || '') ? p.scheduledTime : undefined,
      estimatedMinutes: Math.max(15, Number(p.estimatedMinutes) || 45),
      loggedMinutes: 0,
      createdAt: new Date().toISOString(),
    }));

    setState((prev) => ({
      ...prev,
      tasks: [...newTasks, ...prev.tasks],
    }));
    setHasUnsyncedChanges(true);
    showNotice(`Applied ${newTasks.length} AI-planned blocks to today's schedule`);
  };

  const handleSaveTask = (
    payload: Omit<TaskItem, 'id' | 'createdAt' | 'loggedMinutes'> & { id?: string }
  ) => {
    setState((prev) => {
      if (payload.id) {
        return {
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === payload.id
              ? {
                  ...t,
                  title: payload.title,
                  notes: payload.notes,
                  category: payload.category,
                  priority: payload.priority,
                  status: payload.status,
                  dueDate: payload.dueDate,
                  scheduledTime: payload.scheduledTime,
                  estimatedMinutes: payload.estimatedMinutes,
                }
              : t
          ),
        };
      }
      const created: TaskItem = {
        id: `t-${Date.now()}`,
        title: payload.title,
        notes: payload.notes,
        category: payload.category,
        priority: payload.priority,
        status: payload.status,
        dueDate: payload.dueDate,
        scheduledTime: payload.scheduledTime,
        estimatedMinutes: payload.estimatedMinutes,
        loggedMinutes: 0,
        createdAt: new Date().toISOString(),
      };
      return { ...prev, tasks: [created, ...prev.tasks] };
    });
    setHasUnsyncedChanges(true);
    showNotice(payload.id ? 'Task updated' : 'Task scheduled');
  };

  const handleDeleteTask = (taskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
    setHasUnsyncedChanges(true);
    showNotice('Task deleted');
  };

  const handleLogFocusMinutes = useCallback(
    (minutes: number, taskId?: string) => {
      const today = getTodayISO();
      setState((prev) => {
        const updatedStats = ensureTodayInStats(prev.dailyStats).map((s) =>
          s.date === today ? { ...s, focusMinutes: s.focusMinutes + minutes } : s
        );
        const updatedTasks = taskId
          ? prev.tasks.map((t) =>
              t.id === taskId ? { ...t, loggedMinutes: t.loggedMinutes + minutes } : t
            )
          : prev.tasks;
        return {
          ...prev,
          dailyStats: updatedStats,
          tasks: updatedTasks,
        };
      });
      setHasUnsyncedChanges(true);
      showNotice(`Logged ${minutes}m focus session`);
    },
    [showNotice]
  );

  const handleCrackDeadline = (deadlineId: string) => {
    const today = getTodayISO();
    let becameCracked = false;
    setState((prev) => {
      const updatedDeadlines = prev.deadlines.map((d) => {
        if (d.id !== deadlineId) return d;
        becameCracked = !d.cracked;
        return {
          ...d,
          cracked: !d.cracked,
          crackedAt: !d.cracked ? new Date().toISOString() : undefined,
          milestones: !d.cracked
            ? d.milestones.map((m) => ({ ...m, completed: true }))
            : d.milestones,
        };
      });

      const updatedStats = ensureTodayInStats(prev.dailyStats).map((s) =>
        s.date === today
          ? {
              ...s,
              deadlinesCracked: Math.max(0, s.deadlinesCracked + (becameCracked ? 1 : -1)),
            }
          : s
      );

      return {
        ...prev,
        deadlines: updatedDeadlines,
        dailyStats: updatedStats,
      };
    });
    setHasUnsyncedChanges(true);
    if (becameCracked && soundEnabled) playAlertChime('complete');
    showNotice(
      becameCracked ? 'Deadline cracked and logged to Achievement Vault' : 'Deadline reopened'
    );
  };

  const handleToggleMilestone = (deadlineId: string, milestoneId: string) => {
    setState((prev) => ({
      ...prev,
      deadlines: prev.deadlines.map((d) =>
        d.id === deadlineId
          ? {
              ...d,
              milestones: d.milestones.map((m) =>
                m.id === milestoneId ? { ...m, completed: !m.completed } : m
              ),
            }
          : d
      ),
    }));
    setHasUnsyncedChanges(true);
  };

  const handleSaveDeadline = (
    payload: Omit<DeadlineItem, 'id' | 'cracked' | 'crackedAt'> & { id?: string }
  ) => {
    setState((prev) => {
      if (payload.id) {
        return {
          ...prev,
          deadlines: prev.deadlines.map((d) =>
            d.id === payload.id
              ? {
                  ...d,
                  title: payload.title,
                  description: payload.description,
                  category: payload.category,
                  dueAt: payload.dueAt,
                  milestones: payload.milestones,
                }
              : d
          ),
        };
      }
      const created: DeadlineItem = {
        id: `d-${Date.now()}`,
        title: payload.title,
        description: payload.description,
        category: payload.category,
        dueAt: payload.dueAt,
        cracked: false,
        milestones: payload.milestones,
      };
      return { ...prev, deadlines: [created, ...prev.deadlines] };
    });
    setHasUnsyncedChanges(true);
    showNotice(payload.id ? 'Deadline updated' : 'Deadline added');
  };

  const handleDeleteDeadline = (deadlineId: string) => {
    setState((prev) => ({
      ...prev,
      deadlines: prev.deadlines.filter((d) => d.id !== deadlineId),
    }));
    setHasUnsyncedChanges(true);
    showNotice('Deadline removed');
  };

  const handleCreateGoal = (payload: Omit<CustomGoal, 'id' | 'completed' | 'currentValue'>) => {
    const newGoal: CustomGoal = {
      id: `g-${Date.now()}`,
      title: payload.title,
      category: payload.category,
      targetValue: payload.targetValue,
      currentValue: 0,
      unit: payload.unit,
      targetDate: payload.targetDate,
      completed: false,
    };
    setState((prev) => ({
      ...prev,
      customGoals: [newGoal, ...prev.customGoals],
    }));
    setHasUnsyncedChanges(true);
    showNotice('Personal target goal added');
  };

  const handleIncrementGoal = (goalId: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      customGoals: prev.customGoals.map((g) => {
        if (g.id !== goalId) return g;
        const nextVal = Math.max(0, Math.min(g.targetValue, g.currentValue + delta));
        return {
          ...g,
          currentValue: nextVal,
          completed: nextVal >= g.targetValue,
        };
      }),
    }));
    setHasUnsyncedChanges(true);
  };

  const handleDeleteGoal = (goalId: string) => {
    setState((prev) => ({
      ...prev,
      customGoals: prev.customGoals.filter((g) => g.id !== goalId),
    }));
    setHasUnsyncedChanges(true);
    showNotice('Goal removed');
  };

  const handleApplyPulledData = (pulled: PulledSheetData, mode: 'merge' | 'replace') => {
    setState((prev) => {
      if (mode === 'replace') {
        return {
          ...prev,
          tasks: pulled.tasks,
          deadlines: pulled.deadlines,
          dailyStats: ensureTodayInStats(pulled.dailyStats),
          customGoals: pulled.customGoals,
        };
      }

      const mergeById = <T extends { id: string }>(local: T[], incoming: T[]): T[] => {
        const map = new Map<string, T>();
        local.forEach((item) => map.set(item.id, item));
        incoming.forEach((item) => map.set(item.id, item));
        return Array.from(map.values());
      };

      const mergeStats = (
        local: DailyProductivityStat[],
        incoming: DailyProductivityStat[]
      ): DailyProductivityStat[] => {
        const map = new Map<string, DailyProductivityStat>();
        local.forEach((s) => map.set(s.date, s));
        incoming.forEach((s) => map.set(s.date, s));
        return ensureTodayInStats(
          Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date))
        );
      };

      return {
        ...prev,
        tasks: mergeById(prev.tasks, pulled.tasks),
        deadlines: mergeById(prev.deadlines, pulled.deadlines),
        dailyStats: mergeStats(prev.dailyStats, pulled.dailyStats),
        customGoals: mergeById(prev.customGoals, pulled.customGoals),
      };
    });
    setHasUnsyncedChanges(false);
    showNotice('Google Sheets data imported into dashboard');
  };

  const handleExportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `piyush-bhatewara-dashboard-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('Exported workspace JSON backup');
  };

  const handleConfirmReset = () => {
    const fresh = createSeedState();
    setState((prev) => ({ ...fresh, theme: prev.theme }));
    setHasUnsyncedChanges(true);
    setResetConfirmOpen(false);
    showNotice('Workspace restored to default sample schedule');
  };

  return (
    <>
      {!authToken || !user ? (
        <MobileLoginScreen onAuthenticated={handleAuthenticated} />
      ) : (
        <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 pb-11">
          <Sidebar
            user={user}
            activeSection={activeSection}
            onSelectSection={setActiveSection}
            theme={state.theme}
            onToggleTheme={handleToggleTheme}
            onExportData={handleExportData}
            onResetData={() => setResetConfirmOpen(true)}
            onLogout={handleLogout}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
            openDeadlinesCount={openDeadlinesCount}
            pendingTasksCount={pendingTasksCount}
          />

          <div className="flex-1 min-w-0 flex flex-col">
            <Header
              activeSection={activeSection}
              notifications={notifications}
              sheetConnection={sheetConnection}
              hasUnsyncedChanges={hasUnsyncedChanges}
              onMarkAllNotificationsRead={() =>
                setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
              }
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              onOpenNewTask={() => {
                setEditingTask(null);
                setDefaultScheduledTime(undefined);
                setTaskModalOpen(true);
              }}
              onOpenNewDeadline={() => {
                setEditingDeadline(null);
                setDeadlineModalOpen(true);
              }}
              onOpenNewGoal={() => setGoalModalOpen(true)}
              onNavigate={setActiveSection}
            />

            <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1380px] w-full mx-auto">
              {activeSection === 'overview' && (
                <OverviewView
                  tasks={state.tasks}
                  deadlines={state.deadlines}
                  dailyStats={state.dailyStats}
                  achievements={achievements}
                  streakDays={streakDays}
                  soundEnabled={soundEnabled}
                  onToggleTaskStatus={handleToggleTaskStatus}
                  onCrackDeadline={handleCrackDeadline}
                  onLogFocusMinutes={handleLogFocusMinutes}
                  onNavigate={setActiveSection}
                  onQuickAddTask={(title) => handleQuickAddTask(title)}
                />
              )}

              {activeSection === 'schedule' && (
                <TasksScheduleView
                  tasks={state.tasks}
                  onToggleTaskStatus={handleToggleTaskStatus}
                  onEditTask={(task) => {
                    setEditingTask(task);
                    setDefaultScheduledTime(undefined);
                    setTaskModalOpen(true);
                  }}
                  onDeleteTask={handleDeleteTask}
                  onNewTaskAtTime={(slot) => {
                    setEditingTask(null);
                    setDefaultScheduledTime(slot);
                    setTaskModalOpen(true);
                  }}
                />
              )}

              {activeSection === 'deadlines' && (
                <DeadlinesView
                  deadlines={state.deadlines}
                  soundEnabled={soundEnabled}
                  browserAlertsEnabled={browserAlertsEnabled}
                  onToggleSound={() => setSoundEnabled((s) => !s)}
                  onRequestBrowserAlerts={handleRequestBrowserAlerts}
                  onCrackDeadline={handleCrackDeadline}
                  onToggleMilestone={handleToggleMilestone}
                  onEditDeadline={(dl) => {
                    setEditingDeadline(dl);
                    setDeadlineModalOpen(true);
                  }}
                  onDeleteDeadline={handleDeleteDeadline}
                  onOpenNewDeadline={() => {
                    setEditingDeadline(null);
                    setDeadlineModalOpen(true);
                  }}
                />
              )}

              {activeSection === 'analytics' && (
                <ProductivityAnalysisView
                  tasks={state.tasks}
                  deadlines={state.deadlines}
                  dailyStats={state.dailyStats}
                  streakDays={streakDays}
                />
              )}

              {activeSection === 'achievements' && (
                <AchievementsView
                  achievements={achievements}
                  customGoals={state.customGoals}
                  streakDays={streakDays}
                  crackedDeadlinesCount={crackedDeadlinesCount}
                  onIncrementGoal={handleIncrementGoal}
                  onDeleteGoal={handleDeleteGoal}
                  onOpenNewGoal={() => setGoalModalOpen(true)}
                />
              )}

              {activeSection === 'sheets' && (
                <GoogleSheetsSyncView
                  googleUser={googleUser}
                  googleAccessToken={googleAccessToken}
                  onGoogleAuthSuccess={(gUser, token) => {
                    setGoogleUser(gUser);
                    setGoogleAccessToken(token);
                  }}
                  onGoogleAuthExpired={() => {
                    clearGoogleAccessToken();
                    setGoogleAccessToken(null);
                  }}
                  onGoogleSignedOut={() => {
                    setGoogleUser(null);
                    setGoogleAccessToken(null);
                  }}
                  state={state}
                  achievements={achievements}
                  connectionMeta={sheetConnection}
                  hasUnsyncedChanges={hasUnsyncedChanges}
                  onConnectSpreadsheet={(meta) => {
                    setSheetConnection(meta);
                    if (meta.lastSyncedAt) setHasUnsyncedChanges(false);
                  }}
                  onDisconnectSpreadsheet={() => {
                    setSheetConnection(null);
                    setHasUnsyncedChanges(false);
                  }}
                  onSyncCompleted={(syncedAtISO) => {
                    setSheetConnection((prev) =>
                      prev ? { ...prev, lastSyncedAt: syncedAtISO } : prev
                    );
                    setHasUnsyncedChanges(false);
                  }}
                  onApplyPulledData={handleApplyPulledData}
                />
              )}

              {activeSection === 'assistant' && (
                <AiAssistantView
                  authToken={authToken}
                  tasks={state.tasks}
                  deadlines={state.deadlines}
                  dailyStats={state.dailyStats}
                  onApplyPlannedTasks={handleApplyPlannedTasks}
                  onQuickAddSuggestedTask={handleQuickAddTask}
                />
              )}

              {activeSection === 'coderunner' && <CodeRunnerView authToken={authToken} />}
            </main>
          </div>

          <TaskModal
            open={taskModalOpen}
            editingTask={editingTask}
            defaultScheduledTime={defaultScheduledTime}
            onClose={() => setTaskModalOpen(false)}
            onSave={handleSaveTask}
          />

          <DeadlineModal
            open={deadlineModalOpen}
            editingDeadline={editingDeadline}
            onClose={() => setDeadlineModalOpen(false)}
            onSave={handleSaveDeadline}
          />

          <GoalModal
            open={goalModalOpen}
            onClose={() => setGoalModalOpen(false)}
            onSave={handleCreateGoal}
          />

          {resetConfirmOpen && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="reset-dialog-title"
            >
              <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-lg">
                <h2
                  id="reset-dialog-title"
                  className="text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  Reset Workspace Data?
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  This will restore your default sample tasks, deadlines, and 14-day analytics. Export a JSON backup first if you want to keep your edits.
                </p>
                <div className="mt-5 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setResetConfirmOpen(false)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmReset}
                    className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Reset Data
                  </button>
                </div>
              </div>
            </div>
          )}

          {notice && (
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-12 right-5 z-40 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-slate-100 px-4 py-2.5 text-xs font-medium text-white dark:text-slate-900 shadow-md max-w-sm"
            >
              {notice}
            </div>
          )}
        </div>
      )}

      {/* Pinned Stationary Golden Signature Footer */}
      <footer className="fixed bottom-0 left-0 right-0 z-40 h-9 bg-slate-950/95 border-t border-amber-500/30 backdrop-blur-xs flex items-center justify-center px-4">
        <p className="text-xs font-semibold tracking-wide bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 bg-clip-text text-transparent">
          Created by Piyush bhatewara
        </p>
      </footer>
    </>
  );
}
