import React from 'react';
import { Award, CheckCircle2, Lock, Plus, Trash2 } from 'lucide-react';
import { AchievementComputed, CustomGoal } from '../types/dashboard';
import { formatReadableDate } from '../utils/dateUtils';

interface AchievementsViewProps {
  achievements: AchievementComputed[];
  customGoals: CustomGoal[];
  streakDays: number;
  crackedDeadlinesCount: number;
  onIncrementGoal: (goalId: string, delta: number) => void;
  onDeleteGoal: (goalId: string) => void;
  onOpenNewGoal: () => void;
}

export const AchievementsView: React.FC<AchievementsViewProps> = ({
  achievements,
  customGoals,
  streakDays,
  crackedDeadlinesCount,
  onIncrementGoal,
  onDeleteGoal,
  onOpenNewGoal,
}) => {
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const completedGoalsCount = customGoals.filter((g) => g.completed).length;

  return (
    <div className="space-y-6">
      {/* Achievement Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Milestones Unlocked
          </p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {unlockedCount}/{achievements.length}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Driven by live task &amp; focus logs
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Deadlines Cracked
          </p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-emerald-700 dark:text-emerald-400">
            {crackedDeadlinesCount}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Verified target completions
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Execution Streak
          </p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {streakDays} days
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Consecutive active days
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Personal Targets Completed
          </p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {completedGoalsCount}/{customGoals.length}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Custom goals in your vault
          </p>
        </div>
      </div>

      {/* System-Tracked Achievements */}
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Earned &amp; In-Progress Achievements
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Automatically evaluated from your tasks, focus hours, and cracked deadlines
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {achievements.map((ach) => (
            <div
              key={ach.id}
              className={`rounded-xl border p-5 flex flex-col justify-between gap-4 ${
                ach.unlocked
                  ? 'border-emerald-200 dark:border-emerald-900/70 bg-white dark:bg-slate-900'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {ach.tier}
                  </span>
                  {ach.unlocked ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      <Award className="h-4 w-4" />
                      Unlocked
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500">
                      <Lock className="h-3.5 w-3.5" />
                      In Progress
                    </span>
                  )}
                </div>

                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {ach.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {ach.description}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 mb-1.5">
                  <span>
                    {ach.current} / {ach.target} {ach.unit}
                  </span>
                  <span>{ach.progressPercent}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-300 ${
                      ach.unlocked ? 'bg-emerald-600' : 'bg-blue-600'
                    }`}
                    style={{ width: `${ach.progressPercent}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Custom Personal Goals */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Personal Target Goals
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Define custom numeric milestones and log incremental progress
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenNewGoal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Goal</span>
          </button>
        </div>

        {customGoals.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No custom personal goals yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Add a measurable target such as Deep Work hours, books read, or certifications.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {customGoals.map((goal) => {
              const pct = Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100));
              return (
                <li
                  key={goal.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {goal.completed && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {goal.title}
                      </p>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>{goal.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Target {formatReadableDate(goal.targetDate)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {goal.currentValue} / {goal.targetValue} {goal.unit} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-2.5 max-w-md h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full transition-[width] duration-300 ${
                          goal.completed ? 'bg-emerald-600' : 'bg-blue-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onIncrementGoal(goal.id, -1)}
                      disabled={goal.currentValue <= 0}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-mono font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
                    >
                      -1
                    </button>
                    <button
                      type="button"
                      onClick={() => onIncrementGoal(goal.id, 1)}
                      disabled={goal.currentValue >= goal.targetValue}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-mono font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
                    >
                      +1 {goal.unit}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(goal.id)}
                      aria-label={`Delete goal "${goal.title}"`}
                      className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
