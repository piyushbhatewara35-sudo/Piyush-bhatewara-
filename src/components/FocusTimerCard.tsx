import React, { useEffect, useState } from 'react';
import { Play, Pause, RotateCcw, Check } from 'lucide-react';
import { TaskItem, TaskStatus } from '../types/dashboard';
import { playAlertChime } from '../utils/sound';

interface FocusTimerCardProps {
  tasks: TaskItem[];
  soundEnabled: boolean;
  onLogFocusMinutes: (minutes: number, taskId?: string) => void;
}

const PRESET_MINUTES = [25, 50, 15];

export const FocusTimerCard: React.FC<FocusTimerCardProps> = ({
  tasks,
  soundEnabled,
  onLogFocusMinutes,
}) => {
  const activeTasks = tasks.filter((t) => t.status !== TaskStatus.Completed);
  const [selectedDuration, setSelectedDuration] = useState<number>(25);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string>(activeTasks[0]?.id || '');
  const [lastLoggedFeedback, setLastLoggedFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedTaskId && activeTasks.length > 0) {
      setSelectedTaskId(activeTasks[0].id);
    }
  }, [activeTasks, selectedTaskId]);

  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          if (soundEnabled) playAlertChime('complete');
          onLogFocusMinutes(selectedDuration, selectedTaskId || undefined);
          setLastLoggedFeedback(`Logged ${selectedDuration}m focus block`);
          return selectedDuration * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning, selectedDuration, selectedTaskId, soundEnabled, onLogFocusMinutes]);

  const handleSelectPreset = (mins: number) => {
    setIsRunning(false);
    setSelectedDuration(mins);
    setSecondsLeft(mins * 60);
    setLastLoggedFeedback(null);
  };

  const handleReset = () => {
    setIsRunning(false);
    setSecondsLeft(selectedDuration * 60);
  };

  const handleLogElapsed = () => {
    const elapsedSeconds = selectedDuration * 60 - secondsLeft;
    const elapsedMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
    const minutesToLog = elapsedSeconds >= 60 ? elapsedMinutes : 5;
    if (soundEnabled) playAlertChime('complete');
    onLogFocusMinutes(minutesToLog, selectedTaskId || undefined);
    setIsRunning(false);
    setSecondsLeft(selectedDuration * 60);
    setLastLoggedFeedback(`Logged +${minutesToLog}m to today's focus`);
    window.setTimeout(() => setLastLoggedFeedback(null), 4000);
  };

  const totalSeconds = selectedDuration * 60;
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formattedClock = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const progressPct = Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100);
  const remainingRatio = secondsLeft / totalSeconds;

  // Color-coded timer phase
  const phaseColor = !isRunning && secondsLeft === totalSeconds
    ? {
        stroke: '#2563EB',
        text: 'text-slate-900 dark:text-slate-100',
        bar: 'bg-blue-600',
        label: 'Ready',
        labelColor: 'text-slate-500 dark:text-slate-400',
      }
    : remainingRatio <= 0.2
    ? {
        stroke: '#D97706',
        text: 'text-amber-700 dark:text-amber-400',
        bar: 'bg-amber-600',
        label: 'Final Stretch',
        labelColor: 'text-amber-700 dark:text-amber-400',
      }
    : isRunning
    ? {
        stroke: '#16A34A',
        text: 'text-emerald-700 dark:text-emerald-400',
        bar: 'bg-emerald-600',
        label: 'Deep Flow Active',
        labelColor: 'text-emerald-700 dark:text-emerald-400',
      }
    : {
        stroke: '#2563EB',
        text: 'text-blue-700 dark:text-blue-400',
        bar: 'bg-blue-600',
        label: 'Paused',
        labelColor: 'text-blue-600 dark:text-blue-400',
      };

  const ringRadius = 38;
  const circumference = 2 * Math.PI * ringRadius;
  const dashOffset = circumference - (progressPct / 100) * circumference;

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Color Focus Timer
          </h2>
          <p className={`text-xs font-medium ${phaseColor.labelColor}`}>
            {phaseColor.label} · {progressPct}% elapsed
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          {PRESET_MINUTES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => handleSelectPreset(m)}
              className={`px-2.5 py-1 text-xs font-mono tabular-nums font-medium rounded-md transition-colors whitespace-nowrap ${
                selectedDuration === m
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {m}m
            </button>
          ))}
        </div>
      </div>

      {/* Color Ring + Clock Display */}
      <div className="flex items-center gap-5 py-2 mb-3">
        <div className="relative h-24 w-24 shrink-0 flex items-center justify-center">
          <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
            <circle
              cx="48"
              cy="48"
              r={ringRadius}
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              className="text-slate-100 dark:text-slate-800"
            />
            <circle
              cx="48"
              cy="48"
              r={ringRadius}
              fill="none"
              stroke={phaseColor.stroke}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-[stroke-dashoffset,stroke] duration-300"
            />
          </svg>
          <span className={`absolute font-mono tabular-nums text-xs font-semibold ${phaseColor.text}`}>
            {progressPct}%
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className={`font-mono tabular-nums text-4xl font-semibold tracking-tight ${phaseColor.text}`}>
            {formattedClock}
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-[width,background-color] duration-300 ${phaseColor.bar}`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Active Task Binding */}
      <div className="mb-4">
        <label
          htmlFor="focus-task-select"
          className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
        >
          Linked task
        </label>
        <select
          id="focus-task-select"
          value={selectedTaskId}
          onChange={(e) => setSelectedTaskId(e.target.value)}
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <option value="">General Deep Work (Unlinked)</option>
          {activeTasks.map((task) => (
            <option key={task.id} value={task.id}>
              {task.title}
            </option>
          ))}
        </select>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setIsRunning((r) => !r)}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          {isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>{isRunning ? 'Pause' : 'Start Focus'}</span>
        </button>

        <button
          type="button"
          onClick={handleLogElapsed}
          title="Log elapsed focus time (or quick +5m block)"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 min-h-[40px] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Log Time</span>
        </button>

        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset timer"
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 min-h-[40px] min-w-[40px] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {lastLoggedFeedback && (
        <p className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          {lastLoggedFeedback}
        </p>
      )}
    </section>
  );
};
