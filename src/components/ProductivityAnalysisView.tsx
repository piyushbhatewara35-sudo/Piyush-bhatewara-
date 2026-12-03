import React, { useMemo, useState } from 'react';
import {
  DailyProductivityStat,
  DeadlineItem,
  TaskCategory,
  TaskItem,
  TaskStatus,
} from '../types/dashboard';
import {
  formatHoursDecimal,
  formatMinutesToHours,
  formatShortDay,
} from '../utils/dateUtils';

interface ProductivityAnalysisViewProps {
  tasks: TaskItem[];
  deadlines: DeadlineItem[];
  dailyStats: DailyProductivityStat[];
  streakDays: number;
}

export const ProductivityAnalysisView: React.FC<ProductivityAnalysisViewProps> = ({
  tasks,
  deadlines,
  dailyStats,
  streakDays,
}) => {
  const [windowDays, setWindowDays] = useState<7 | 14>(14);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const windowedStats = useMemo(() => {
    return dailyStats.slice(-windowDays);
  }, [dailyStats, windowDays]);

  const totalFocusMinutes = windowedStats.reduce((s, d) => s + d.focusMinutes, 0);
  const totalTasksDone = windowedStats.reduce((s, d) => s + d.tasksCompleted, 0);
  const avgDailyMinutes =
    windowedStats.length > 0 ? Math.round(totalFocusMinutes / windowedStats.length) : 0;

  const peakDay = useMemo(() => {
    if (windowedStats.length === 0) return null;
    return windowedStats.reduce((best, curr) =>
      curr.focusMinutes > best.focusMinutes ? curr : best
    );
  }, [windowedStats]);

  // Category time & completion breakdown from actual tasks
  const categoryBreakdown = useMemo(() => {
    const categories = Object.values(TaskCategory);
    const map = new Map<
      TaskCategory,
      { minutes: number; totalTasks: number; completedTasks: number }
    >();

    categories.forEach((cat) =>
      map.set(cat, { minutes: 0, totalTasks: 0, completedTasks: 0 })
    );

    tasks.forEach((t) => {
      const entry = map.get(t.category);
      if (!entry) return;
      entry.totalTasks += 1;
      if (t.status === TaskStatus.Completed) entry.completedTasks += 1;
      // Use loggedMinutes if > 0, else estimatedMinutes weighted for completed/in-progress
      const effectiveMins =
        t.loggedMinutes > 0
          ? t.loggedMinutes
          : t.status === TaskStatus.Completed
          ? t.estimatedMinutes
          : Math.round(t.estimatedMinutes * 0.35);
      entry.minutes += effectiveMins;
    });

    const totalCategoryMins = Array.from(map.values()).reduce((s, v) => s + v.minutes, 0);

    return categories
      .map((cat) => {
        const val = map.get(cat)!;
        const sharePct =
          totalCategoryMins > 0 ? Math.round((val.minutes / totalCategoryMins) * 100) : 0;
        return {
          category: cat,
          minutes: val.minutes,
          totalTasks: val.totalTasks,
          completedTasks: val.completedTasks,
          sharePct,
        };
      })
      .sort((a, b) => b.minutes - a.minutes);
  }, [tasks]);

  // SVG Chart geometry
  const chartWidth = 720;
  const chartHeight = 230;
  const padLeft = 42;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 34;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;

  const maxMinutes = Math.max(
    240,
    ...windowedStats.map((d) => Math.ceil(d.focusMinutes / 60) * 60)
  );
  const maxTasks = Math.max(6, ...windowedStats.map((d) => d.tasksCompleted));

  const barStep = windowedStats.length > 0 ? plotW / windowedStats.length : plotW;
  const barWidth = Math.min(34, Math.max(14, barStep * 0.56));

  const linePoints = windowedStats
    .map((d, i) => {
      const cx = padLeft + i * barStep + barStep / 2;
      const cy = padTop + plotH - (d.tasksCompleted / maxTasks) * plotH;
      return `${cx},${cy}`;
    })
    .join(' ');

  const hoveredStat = hoveredIdx !== null ? windowedStats[hoveredIdx] : null;

  const crackedCount = deadlines.filter((d) => d.cracked).length;

  return (
    <div className="space-y-6">
      {/* Top Analytical KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Focus Volume ({windowDays}d)
          </p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {formatHoursDecimal(totalFocusMinutes)} hrs
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Avg {formatMinutesToHours(avgDailyMinutes)} / day
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tasks Executed ({windowDays}d)
          </p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {totalTasksDone}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {(totalTasksDone / windowDays).toFixed(1)} tasks / day
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Peak Output Day
          </p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {peakDay ? formatMinutesToHours(peakDay.focusMinutes) : '0m'}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {peakDay
              ? `${formatShortDay(peakDay.date)} · ${peakDay.tasksCompleted} tasks`
              : 'No focus logged yet'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Execution Streak &amp; Cracks
          </p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {streakDays} days
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {crackedCount} deadlines cracked total
          </p>
        </div>
      </div>

      {/* Main Chart + Category Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Dual-Series Focus & Completion Chart */}
        <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Focus Hours &amp; Task Velocity Trend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bars indicate daily focus duration · Line traces completed tasks
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              {([7, 14] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setWindowDays(days)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    windowDays === days
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {days} Days
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Hover Readout */}
          <div className="mb-3 h-5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            {hoveredStat ? (
              <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100 font-medium">
                {formatShortDay(hoveredStat.date)} · {formatMinutesToHours(hoveredStat.focusMinutes)} focus ·{' '}
                {hoveredStat.tasksCompleted} tasks completed
              </span>
            ) : (
              <span>Hover any day bar to inspect exact focus minutes and task count</span>
            )}
            <span className="hidden sm:inline-flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-blue-600" />
                Focus Hrs
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3 bg-emerald-600" />
                Tasks Done
              </span>
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="w-full h-auto min-w-[480px]"
              role="img"
              aria-label="Daily focus hours and completed tasks trend chart"
            >
              {/* Horizontal Gridlines */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padTop + plotH - ratio * plotH;
                const labelHours = ((ratio * maxMinutes) / 60).toFixed(1);
                return (
                  <g key={ratio}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={chartWidth - padRight}
                      y2={y}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-800"
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono tabular-nums"
                    >
                      {labelHours}h
                    </text>
                  </g>
                );
              })}

              {/* Focus Bars */}
              {windowedStats.map((d, i) => {
                const cx = padLeft + i * barStep + barStep / 2;
                const barH = Math.max(3, (d.focusMinutes / maxMinutes) * plotH);
                const x = cx - barWidth / 2;
                const y = padTop + plotH - barH;
                const isHovered = hoveredIdx === i;

                return (
                  <g
                    key={d.date}
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={padLeft + i * barStep}
                      y={padTop}
                      width={barStep}
                      height={plotH}
                      fill="transparent"
                    />
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barH}
                      rx={3}
                      className={
                        isHovered
                          ? 'fill-blue-700 dark:fill-blue-400'
                          : 'fill-blue-600/85 dark:fill-blue-500/85'
                      }
                    />
                    {(windowDays === 7 || i % 2 === 0 || i === windowedStats.length - 1) && (
                      <text
                        x={cx}
                        y={chartHeight - 10}
                        textAnchor="middle"
                        className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                      >
                        {d.date.slice(5)}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Tasks Completed Trend Line */}
              {windowedStats.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#16A34A"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={linePoints}
                />
              )}

              {windowedStats.map((d, i) => {
                const cx = padLeft + i * barStep + barStep / 2;
                const cy = padTop + plotH - (d.tasksCompleted / maxTasks) * plotH;
                return (
                  <circle
                    key={`pt-${d.date}`}
                    cx={cx}
                    cy={cy}
                    r={hoveredIdx === i ? 4.5 : 3}
                    fill="#16A34A"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                    className="pointer-events-none"
                  />
                );
              })}
            </svg>
          </div>
        </section>

        {/* Category Time Allocation */}
        <section className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Allocation by Domain
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Time weight &amp; completion across focus categories
          </p>

          <div className="space-y-4">
            {categoryBreakdown.map((item) => (
              <div key={item.category}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {item.category}
                  </span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {formatMinutesToHours(item.minutes)} · {item.sharePct}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 dark:bg-blue-500 transition-[width] duration-300"
                    style={{ width: `${item.sharePct}%` }}
                  />
                </div>
                <p className="mt-1 text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  {item.completedTasks}/{item.totalTasks} tasks completed
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Daily Log Ledger Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Daily Execution Ledger
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Exact daily focus time, task completions, and deadline cracks
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900">
                <th className="py-3 pl-5 pr-3">Date</th>
                <th className="py-3 px-3 text-right">Focus Logged</th>
                <th className="py-3 px-3 text-right">Tasks Completed</th>
                <th className="py-3 px-3 text-right">Deadlines Cracked</th>
                <th className="py-3 pl-3 pr-5 text-right">Daily Target (3h)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {[...windowedStats].reverse().map((day) => {
                const targetMet = day.focusMinutes >= 180;
                return (
                  <tr
                    key={day.date}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 pl-5 pr-3 font-medium text-slate-800 dark:text-slate-200">
                      {formatShortDay(day.date)}{' '}
                      <span className="font-mono text-slate-400 dark:text-slate-500">
                        ({day.date})
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {formatMinutesToHours(day.focusMinutes)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {day.tasksCompleted}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {day.deadlinesCracked}
                    </td>
                    <td
                      className={`py-3 pl-3 pr-5 text-right font-medium ${
                        targetMet
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {targetMet ? 'Met' : 'In Progress'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
