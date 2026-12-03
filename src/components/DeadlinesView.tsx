import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Circle,
  Clock,
  Pencil,
  Trash2,
  ShieldCheck,
} from 'lucide-react';
import { DeadlineItem } from '../types/dashboard';
import { getDeadlineCountdown, UrgencyState } from '../utils/dateUtils';

interface DeadlinesViewProps {
  deadlines: DeadlineItem[];
  soundEnabled: boolean;
  browserAlertsEnabled: boolean;
  onToggleSound: () => void;
  onRequestBrowserAlerts: () => void;
  onCrackDeadline: (deadlineId: string) => void;
  onToggleMilestone: (deadlineId: string, milestoneId: string) => void;
  onEditDeadline: (deadline: DeadlineItem) => void;
  onDeleteDeadline: (deadlineId: string) => void;
  onOpenNewDeadline: () => void;
}

type DeadlineFilter = 'all' | 'active' | 'critical' | 'cracked';

export const DeadlinesView: React.FC<DeadlinesViewProps> = ({
  deadlines,
  soundEnabled,
  browserAlertsEnabled,
  onToggleSound,
  onRequestBrowserAlerts,
  onCrackDeadline,
  onToggleMilestone,
  onEditDeadline,
  onDeleteDeadline,
  onOpenNewDeadline,
}) => {
  const [filter, setFilter] = useState<DeadlineFilter>('all');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Tick every second for crisp live color countdown timers
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const enriched = useMemo(() => {
    return deadlines
      .map((d) => ({
        deadline: d,
        countdown: getDeadlineCountdown(d.dueAt, d.cracked, d.crackedAt, nowMs),
      }))
      .sort((a, b) => {
        if (a.deadline.cracked !== b.deadline.cracked) {
          return a.deadline.cracked ? 1 : -1;
        }
        return new Date(a.deadline.dueAt).getTime() - new Date(b.deadline.dueAt).getTime();
      });
  }, [deadlines, nowMs]);

  const filtered = useMemo(() => {
    return enriched.filter(({ deadline, countdown }) => {
      if (filter === 'active') return !deadline.cracked;
      if (filter === 'critical') {
        return (
          !deadline.cracked &&
          (countdown.urgency === 'critical' ||
            countdown.urgency === 'overdue' ||
            countdown.urgency === 'approaching')
        );
      }
      if (filter === 'cracked') return deadline.cracked;
      return true;
    });
  }, [enriched, filter]);

  const totalCount = deadlines.length;
  const crackedCount = deadlines.filter((d) => d.cracked).length;
  const urgentCount = enriched.filter(
    ({ deadline, countdown }) =>
      !deadline.cracked &&
      (countdown.urgency === 'critical' || countdown.urgency === 'overdue')
  ).length;
  const crackRate = totalCount > 0 ? Math.round((crackedCount / totalCount) * 100) : 0;

  const getTimerColorClasses = (urgency: UrgencyState) => {
    switch (urgency) {
      case 'cracked':
        return 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300';
      case 'overdue':
        return 'border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300';
      case 'critical':
        return 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300';
      case 'approaching':
        return 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300';
      default:
        return 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300';
    }
  };

  return (
    <div className="space-y-6">
      {/* Deadline Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Deadline Crack Rate
          </p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {crackRate}%
            </span>
            <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
              {crackedCount} of {totalCount} cracked
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Immediate Attention (&lt; 24h)
          </p>
          <div className="mt-2 flex items-baseline justify-between">
            <span
              className={`font-mono tabular-nums text-2xl font-semibold ${
                urgentCount > 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {urgentCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {urgentCount > 0 ? 'Auto-alerts monitoring cutoff' : 'No immediate risk'}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Automatic Deadline Alerts
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRequestBrowserAlerts}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                browserAlertsEnabled
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Bell className="h-3.5 w-3.5" />
              <span>{browserAlertsEnabled ? 'Push Alerts On' : 'Enable Push Alerts'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleSound}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {soundEnabled ? 'Chime: On' : 'Chime: Off'}
            </button>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
          {(
            [
              { id: 'all', label: 'All Deadlines' },
              { id: 'active', label: 'Active' },
              { id: 'critical', label: 'Urgent' },
              { id: 'cracked', label: 'Cracked' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Deadlines List */}
      {filtered.length === 0 ? (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No deadlines in this filter view
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Create a target deadline with milestones to track live color countdowns and automatic alerts.
          </p>
          <button
            type="button"
            onClick={onOpenNewDeadline}
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            Add First Deadline
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map(({ deadline, countdown }) => {
            const completedSteps = deadline.milestones.filter((m) => m.completed).length;
            const totalSteps = deadline.milestones.length;
            const milestonePct =
              totalSteps > 0
                ? Math.round((completedSteps / totalSteps) * 100)
                : deadline.cracked
                ? 100
                : 0;

            const dueFormatted = new Date(deadline.dueAt).toLocaleString('en-US', {
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            });

            return (
              <section
                key={deadline.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  {/* Live Color-Coded Countdown Strip */}
                  <div
                    className={`mb-4 rounded-lg border px-3.5 py-2.5 flex items-center justify-between gap-3 ${getTimerColorClasses(
                      countdown.urgency
                    )}`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      {countdown.urgency === 'cracked' ? (
                        <ShieldCheck className="h-4 w-4 shrink-0" />
                      ) : countdown.urgency === 'overdue' || countdown.urgency === 'critical' ? (
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                      ) : (
                        <Clock className="h-4 w-4 shrink-0" />
                      )}
                      <span>{countdown.label}</span>
                    </span>
                    <span className="font-mono tabular-nums text-sm font-semibold tracking-tight">
                      {countdown.liveClock}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
                        <span>{deadline.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{dueFormatted}</span>
                      </div>
                      <h3
                        className={`text-base font-semibold ${
                          deadline.cracked
                            ? 'text-slate-500 dark:text-slate-400 line-through'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {deadline.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditDeadline(deadline)}
                        aria-label={`Edit "${deadline.title}"`}
                        className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteDeadline(deadline.id)}
                        aria-label={`Delete "${deadline.title}"`}
                        className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {deadline.description && (
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {deadline.description}
                    </p>
                  )}

                  {/* Milestone Progress */}
                  {totalSteps > 0 && (
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                        <span>Execution Steps</span>
                        <span className="font-mono tabular-nums">
                          {completedSteps}/{totalSteps} ({milestonePct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-3">
                        <div
                          className={`h-full transition-[width] duration-300 ${
                            deadline.cracked ? 'bg-emerald-600' : 'bg-blue-600'
                          }`}
                          style={{ width: `${milestonePct}%` }}
                        />
                      </div>

                      <ul className="space-y-2">
                        {deadline.milestones.map((m) => (
                          <li key={m.id}>
                            <button
                              type="button"
                              onClick={() => onToggleMilestone(deadline.id, m.id)}
                              className="w-full flex items-center gap-2.5 text-left text-xs py-1 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100"
                            >
                              {m.completed ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              ) : (
                                <Circle className="h-4 w-4 text-slate-400 shrink-0" />
                              )}
                              <span
                                className={
                                  m.completed
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : ''
                                }
                              >
                                {m.title}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {deadline.cracked
                      ? 'Recorded in Achievement Vault'
                      : 'Complete steps & crack before cutoff'}
                  </span>

                  <button
                    type="button"
                    onClick={() => onCrackDeadline(deadline.id)}
                    className={`rounded-lg px-4 py-2 min-h-[38px] text-xs font-semibold transition-colors whitespace-nowrap ${
                      deadline.cracked
                        ? 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                    }`}
                  >
                    {deadline.cracked ? 'Reopen Deadline' : 'Crack Deadline'}
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
