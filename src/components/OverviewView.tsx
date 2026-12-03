import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  ArrowRight,
  AlertTriangle,
  Flame,
  Trophy,
  Sparkles,
  Code2,
  FileSpreadsheet,
} from 'lucide-react';
import {
  AchievementComputed,
  DailyProductivityStat,
  DeadlineItem,
  NavSection,
  TaskItem,
  TaskStatus,
} from '../types/dashboard';
import {
  formatHoursDecimal,
  formatMinutesToHours,
  formatTime12h,
  getDeadlineCountdown,
  getTodayISO,
} from '../utils/dateUtils';
import { FocusTimerCard } from './FocusTimerCard';

interface OverviewViewProps {
  tasks: TaskItem[];
  deadlines: DeadlineItem[];
  dailyStats: DailyProductivityStat[];
  achievements: AchievementComputed[];
  streakDays: number;
  soundEnabled: boolean;
  onToggleTaskStatus: (taskId: string) => void;
  onCrackDeadline: (deadlineId: string) => void;
  onLogFocusMinutes: (minutes: number, taskId?: string) => void;
  onNavigate: (section: NavSection) => void;
  onQuickAddTask: (title: string) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  tasks,
  deadlines,
  dailyStats,
  achievements,
  streakDays,
  soundEnabled,
  onToggleTaskStatus,
  onCrackDeadline,
  onLogFocusMinutes,
  onNavigate,
  onQuickAddTask,
}) => {
  const [quickTitle, setQuickTitle] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const todayISO = getTodayISO();

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const todayTasks = tasks
    .filter((t) => t.dueDate === todayISO)
    .sort((a, b) => (a.scheduledTime || '23:59').localeCompare(b.scheduledTime || '23:59'));

  const todayCompleted = todayTasks.filter((t) => t.status === TaskStatus.Completed).length;
  const todayTotal = todayTasks.length;
  const todayProgressPct = todayTotal > 0 ? Math.round((todayCompleted / todayTotal) * 100) : 0;

  const todayStat = dailyStats.find((s) => s.date === todayISO);
  const todayFocusMinutes = todayStat?.focusMinutes || 0;

  const crackedDeadlines = deadlines.filter((d) => d.cracked).length;
  const openDeadlines = deadlines
    .filter((d) => !d.cracked)
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());

  const unlockedAchievements = achievements.filter((a) => a.unlocked).length;
  const nextAchievement = achievements
    .filter((a) => !a.unlocked)
    .sort((a, b) => b.progressPercent - a.progressPercent)[0];

  const last7Stats = dailyStats.slice(-7);
  const maxFocus7 = Math.max(240, ...last7Stats.map((s) => s.focusMinutes));

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    onQuickAddTask(trimmed);
    setQuickTitle('');
  };

  return (
    <div className="space-y-6">
      {/* 4-Column Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Today&apos;s Task Progress
          </p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {todayCompleted}/{todayTotal}
            </span>
            <span className="font-mono tabular-nums text-xs font-medium text-blue-600 dark:text-blue-400">
              {todayProgressPct}% done
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-[width] duration-300"
              style={{ width: `${todayProgressPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Deadlines Cracked
          </p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {crackedDeadlines}
            </span>
            <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
              {openDeadlines.length} active
            </span>
          </div>
          <p className="mt-3 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {openDeadlines[0]
              ? `Next: ${getDeadlineCountdown(openDeadlines[0].dueAt, false, undefined, nowMs).liveClock}`
              : 'All tracked deadlines cleared'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Focus Logged Today
          </p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {formatMinutesToHours(todayFocusMinutes)}
            </span>
            <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
              Target 4.0h
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-[width] duration-300"
              style={{ width: `${Math.min(100, Math.round((todayFocusMinutes / 240) * 100))}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Cadence &amp; Achievements
          </p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100">
              <Flame className="h-5 w-5 text-amber-600 dark:text-amber-500" />
              {streakDays}d
            </span>
            <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
              {unlockedAchievements}/{achievements.length} unlocked
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Unbroken daily execution streak
          </p>
        </div>
      </div>

      {/* Quick AI, Code Runner & Google Sheets Action Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('assistant')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-4 hover:border-blue-300 dark:hover:border-blue-800 transition-colors flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Sparkles className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Gemini AI Assistant
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Auto-plan schedules &amp; suggestions
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('coderunner')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-4 hover:border-emerald-300 dark:hover:border-emerald-800 transition-colors flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Code2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Sandboxed Code Runner
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Run JS &amp; HTML with Gemini review
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('sheets')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-4 hover:border-emerald-300 dark:hover:border-emerald-800 transition-colors flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3 min-w-0">
            <FileSpreadsheet className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Google Sheets Sync
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Two-way sync across all 4 tabs
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
        </button>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Today&apos;s Tasking Schedule
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Time-blocked plan and execution checklist
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('schedule')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                <span>Full Schedule</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <form
              onSubmit={handleQuickSubmit}
              className="flex items-center gap-2 px-5 py-3 border-b border-slate-100 dark:border-slate-800/80"
            >
              <input
                type="text"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder="Quick add task to today's schedule..."
                aria-label="Quick add task to today's schedule"
                className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!quickTitle.trim()}
                className="rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                Add Task
              </button>
            </form>

            {todayTasks.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No tasks scheduled for today yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Add a task above or ask Gemini AI Assistant to generate an automatic plan.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {todayTasks.map((task) => {
                  const isDone = task.status === TaskStatus.Completed;
                  return (
                    <li
                      key={task.id}
                      className="flex items-start justify-between gap-4 px-5 py-3.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => onToggleTaskStatus(task.id)}
                          aria-label={
                            isDone ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" complete`
                          }
                          className="mt-0.5 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-full"
                        >
                          {isDone ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Circle className="h-5 w-5" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-medium ${
                              isDone
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {task.title}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono tabular-nums">
                              {formatTime12h(task.scheduledTime)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{task.category}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                task.priority === 'High'
                                  ? 'font-medium text-amber-700 dark:text-amber-400'
                                  : ''
                              }
                            >
                              {task.priority} priority
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {task.estimatedMinutes}m est
                            </span>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  7-Day Focus Output
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Daily hours logged across the past week
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                <span>Deep Analysis</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-3 items-end h-36 pt-4">
              {last7Stats.map((day) => {
                const heightPct = Math.max(8, Math.round((day.focusMinutes / maxFocus7) * 100));
                const isToday = day.date === todayISO;
                const weekdayLabel = new Date(`${day.date}T12:00:00`).toLocaleDateString('en-US', {
                  weekday: 'short',
                });

                return (
                  <div key={day.date} className="flex flex-col items-center h-full justify-end gap-2">
                    <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                      {formatHoursDecimal(day.focusMinutes)}h
                    </span>
                    <div className="w-full max-w-[36px] flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t-md transition-[height] duration-300 ${
                          isToday
                            ? 'bg-blue-600 dark:bg-blue-500'
                            : 'bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600'
                        }`}
                        style={{ height: `${heightPct}%` }}
                        title={`${day.date}: ${formatMinutesToHours(day.focusMinutes)} · ${day.tasksCompleted} tasks`}
                      />
                    </div>
                    <span
                      className={`text-xs ${
                        isToday
                          ? 'font-semibold text-blue-600 dark:text-blue-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {weekdayLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <FocusTimerCard
            tasks={tasks}
            soundEnabled={soundEnabled}
            onLogFocusMinutes={onLogFocusMinutes}
          />

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Live Deadline Color Timers
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Real-time countdowns with automatic notifications
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('deadlines')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                <span>All Deadlines</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {openDeadlines.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Every deadline has been cracked
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Add a new deadline target to stay ahead of your schedule.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {openDeadlines.slice(0, 3).map((deadline) => {
                  const countdown = getDeadlineCountdown(
                    deadline.dueAt,
                    deadline.cracked,
                    deadline.crackedAt,
                    nowMs
                  );
                  const completedSteps = deadline.milestones.filter((m) => m.completed).length;
                  const totalSteps = deadline.milestones.length;

                  const timerColorClass =
                    countdown.urgency === 'overdue'
                      ? 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900'
                      : countdown.urgency === 'critical'
                      ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'
                      : countdown.urgency === 'approaching'
                      ? 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900'
                      : 'text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700';

                  return (
                    <li key={deadline.id} className="px-5 py-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {deadline.title}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                            <span>{deadline.category}</span>
                            {totalSteps > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {completedSteps}/{totalSteps} steps
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onCrackDeadline(deadline.id)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 min-h-[34px] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-300 dark:hover:border-emerald-800 transition-colors whitespace-nowrap shrink-0"
                        >
                          Crack
                        </button>
                      </div>

                      <div
                        className={`rounded-lg border px-3 py-1.5 flex items-center justify-between text-xs ${timerColorClass}`}
                      >
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          {countdown.urgency === 'overdue' || countdown.urgency === 'critical' ? (
                            <AlertTriangle className="h-3.5 w-3.5" />
                          ) : (
                            <Clock className="h-3.5 w-3.5" />
                          )}
                          {countdown.label}
                        </span>
                        <span className="font-mono tabular-nums font-semibold">
                          {countdown.liveClock}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {nextAchievement && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex items-center justify-between gap-4 mb-3">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Closest Achievement Unlock
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('achievements')}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                >
                  View Vault
                </button>
              </div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {nextAchievement.title}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {nextAchievement.description}
              </p>
              <div className="mt-3 flex items-center justify-between text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                <span>
                  {nextAchievement.current} / {nextAchievement.target} {nextAchievement.unit}
                </span>
                <span>{nextAchievement.progressPercent}%</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-amber-600 dark:bg-amber-500 transition-[width] duration-300"
                  style={{ width: `${nextAchievement.progressPercent}%` }}
                />
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
