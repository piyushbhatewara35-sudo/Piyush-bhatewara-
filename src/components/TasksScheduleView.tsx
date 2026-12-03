import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Search,
  Pencil,
  Trash2,
  Clock,
  Plus,
} from 'lucide-react';
import {
  TaskCategory,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '../types/dashboard';
import {
  formatReadableDate,
  formatTime12h,
  getTodayISO,
} from '../utils/dateUtils';

interface TasksScheduleViewProps {
  tasks: TaskItem[];
  onToggleTaskStatus: (taskId: string) => void;
  onEditTask: (task: TaskItem) => void;
  onDeleteTask: (taskId: string) => void;
  onNewTaskAtTime: (scheduledTime?: string) => void;
}

const SCHEDULE_SLOTS = [
  '07:00',
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
  '19:00',
  '20:00',
  '21:00',
];

export const TasksScheduleView: React.FC<TasksScheduleViewProps> = ({
  tasks,
  onToggleTaskStatus,
  onEditTask,
  onDeleteTask,
  onNewTaskAtTime,
}) => {
  const [viewMode, setViewMode] = useState<'list' | 'timeline'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | TaskStatus>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | TaskCategory>('All');
  const [selectedScheduleDate, setSelectedScheduleDate] = useState<string>(getTodayISO());

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...tasks]
      .filter((task) => {
        if (statusFilter !== 'All' && task.status !== statusFilter) return false;
        if (categoryFilter !== 'All' && task.category !== categoryFilter) return false;
        if (
          q &&
          !task.title.toLowerCase().includes(q) &&
          !(task.notes || '').toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === TaskStatus.Completed && b.status !== TaskStatus.Completed) return 1;
        if (a.status !== TaskStatus.Completed && b.status === TaskStatus.Completed) return -1;
        const dateCmp = a.dueDate.localeCompare(b.dueDate);
        if (dateCmp !== 0) return dateCmp;
        return (a.scheduledTime || '23:59').localeCompare(b.scheduledTime || '23:59');
      });
  }, [tasks, searchQuery, statusFilter, categoryFilter]);

  const scheduleDayTasks = useMemo(() => {
    return tasks
      .filter((t) => t.dueDate === selectedScheduleDate)
      .sort((a, b) => (a.scheduledTime || '23:59').localeCompare(b.scheduledTime || '23:59'));
  }, [tasks, selectedScheduleDate]);

  const unscheduledDayTasks = scheduleDayTasks.filter((t) => !t.scheduledTime);

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* View Mode Segmented Switch */}
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Task Planner
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'timeline'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Daily Time-Block Schedule
            </button>
          </div>

          {viewMode === 'list' && (
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
              {(['All', TaskStatus.Todo, TaskStatus.InProgress, TaskStatus.Completed] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      statusFilter === st
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
            </div>
          )}
        </div>

        {viewMode === 'list' ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks or notes..."
                aria-label="Search tasks"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 min-h-[40px] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'All' | TaskCategory)}
              aria-label="Filter by category"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 min-h-[40px] text-xs text-slate-800 dark:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <option value="All">All Categories</option>
              {Object.values(TaskCategory).map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <label
              htmlFor="schedule-date-picker"
              className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap"
            >
              Schedule Date
            </label>
            <input
              id="schedule-date-picker"
              type="date"
              value={selectedScheduleDate}
              onChange={(e) => setSelectedScheduleDate(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 min-h-[40px] text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
          </div>
        )}
      </div>

      {viewMode === 'list' ? (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {filteredTasks.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No tasks match your current filters
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Clear filters or create a new scheduled task to keep momentum.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('All');
                  setCategoryFilter('All');
                }}
                className="mt-4 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900">
                    <th className="py-3 pl-5 pr-3 w-10">Done</th>
                    <th className="py-3 px-3">Task &amp; Details</th>
                    <th className="py-3 px-3 whitespace-nowrap">Schedule</th>
                    <th className="py-3 px-3 whitespace-nowrap">Priority</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Est / Logged</th>
                    <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {filteredTasks.map((task) => {
                    const isDone = task.status === TaskStatus.Completed;
                    const priorityTextClass =
                      task.priority === TaskPriority.High
                        ? 'text-red-600 dark:text-red-400 font-medium'
                        : task.priority === TaskPriority.Medium
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-500 dark:text-slate-400';

                    return (
                      <tr
                        key={task.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3.5 pl-5 pr-3 align-top">
                          <button
                            type="button"
                            onClick={() => onToggleTaskStatus(task.id)}
                            aria-label={
                              isDone ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" complete`
                            }
                            className="mt-0.5 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                          >
                            {isDone ? (
                              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Circle className="h-5 w-5" />
                            )}
                          </button>
                        </td>

                        <td className="py-3.5 px-3 align-top min-w-[260px]">
                          <p
                            className={`font-medium ${
                              isDone
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {task.title}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                            <span>{task.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>{task.status}</span>
                            {task.notes && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate max-w-md">{task.notes}</span>
                              </>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-3 align-top whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">
                          <div className="font-mono tabular-nums">
                            {formatReadableDate(task.dueDate)}
                          </div>
                          <div className="mt-0.5 font-mono tabular-nums text-slate-400 dark:text-slate-500">
                            {formatTime12h(task.scheduledTime)}
                          </div>
                        </td>

                        <td className={`py-3.5 px-3 align-top whitespace-nowrap text-xs ${priorityTextClass}`}>
                          {task.priority}
                        </td>

                        <td className="py-3.5 px-3 align-top text-right whitespace-nowrap font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                          {task.loggedMinutes}m / {task.estimatedMinutes}m
                        </td>

                        <td className="py-3.5 pl-3 pr-5 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditTask(task)}
                              aria-label={`Edit "${task.title}"`}
                              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTask(task.id)}
                              aria-label={`Delete "${task.title}"`}
                              className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Hourly Day Timeline */}
          <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Day Timeline · {formatReadableDate(selectedScheduleDate)}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any open hour slot to schedule a task block
                </p>
              </div>
              <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                {scheduleDayTasks.length} tasks
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {SCHEDULE_SLOTS.map((slot) => {
                const slotHour = slot.slice(0, 2);
                const slotTasks = scheduleDayTasks.filter(
                  (t) => t.scheduledTime && t.scheduledTime.startsWith(slotHour)
                );

                return (
                  <div
                    key={slot}
                    className="grid grid-cols-[88px_1fr] min-h-[56px] items-stretch"
                  >
                    <div className="px-4 py-3 border-r border-slate-100 dark:border-slate-800 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 flex items-start">
                      {formatTime12h(slot)}
                    </div>

                    <div className="px-4 py-2.5 flex flex-col justify-center gap-2">
                      {slotTasks.length > 0 ? (
                        slotTasks.map((task) => {
                          const isDone = task.status === TaskStatus.Completed;
                          return (
                            <div
                              key={task.id}
                              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <button
                                  type="button"
                                  onClick={() => onToggleTaskStatus(task.id)}
                                  aria-label={`Toggle "${task.title}"`}
                                  className="text-slate-400 hover:text-blue-600 shrink-0"
                                >
                                  {isDone ? (
                                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                                  ) : (
                                    <Circle className="h-4 w-4" />
                                  )}
                                </button>
                                <div className="min-w-0">
                                  <p
                                    className={`text-sm font-medium truncate ${
                                      isDone
                                        ? 'line-through text-slate-400 dark:text-slate-500'
                                        : 'text-slate-900 dark:text-slate-100'
                                    }`}
                                  >
                                    {task.title}
                                  </p>
                                  <p className="text-xs text-slate-500 dark:text-slate-400">
                                    <span className="font-mono tabular-nums">
                                      {formatTime12h(task.scheduledTime)}
                                    </span>{' '}
                                    · {task.category} ·{' '}
                                    <span className="font-mono tabular-nums">
                                      {task.estimatedMinutes}m
                                    </span>
                                  </p>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => onEditTask(task)}
                                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                              >
                                Edit
                              </button>
                            </div>
                          );
                        })
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNewTaskAtTime(slot)}
                          className="group w-full text-left flex items-center gap-2 py-1 text-xs text-slate-400 dark:text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                        >
                          <Plus className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                          <span>Open window · Schedule block at {formatTime12h(slot)}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Unscheduled Queue */}
          <section className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="h-4 w-4 text-slate-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Unscheduled for This Day
              </h2>
            </div>

            {unscheduledDayTasks.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                All tasks for {formatReadableDate(selectedScheduleDate)} have assigned time slots.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {unscheduledDayTasks.map((task) => (
                  <li key={task.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {task.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {task.category} · {task.estimatedMinutes}m
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                    >
                      Assign Slot
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
