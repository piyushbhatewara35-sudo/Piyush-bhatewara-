import { AchievementComputed, DashboardState, TaskStatus } from '../types/dashboard';

export function computeStreak(state: DashboardState): number {
  const sorted = [...state.dailyStats].sort((a, b) => b.date.localeCompare(a.date));
  let streak = 0;
  for (const stat of sorted) {
    if (stat.focusMinutes >= 30 || stat.tasksCompleted >= 1) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

export function computeAchievements(state: DashboardState): AchievementComputed[] {
  const completedTasks = state.tasks.filter((t) => t.status === TaskStatus.Completed).length;
  const totalLoggedTasksCompleted = state.dailyStats.reduce((sum, d) => sum + d.tasksCompleted, 0);
  const effectiveTasksDone = Math.max(completedTasks, totalLoggedTasksCompleted);

  const crackedDeadlines = state.deadlines.filter((d) => d.cracked).length;
  const totalFocusMinutes = state.dailyStats.reduce((sum, d) => sum + d.focusMinutes, 0);
  const totalFocusHours = Number((totalFocusMinutes / 60).toFixed(1));
  const streakDays = computeStreak(state);
  const completedGoals = state.customGoals.filter((g) => g.completed).length;

  const definitions: Omit<AchievementComputed, 'unlocked' | 'progressPercent'>[] = [
    {
      id: 'ach-first-crack',
      title: 'First Deadline Cracked',
      description: 'Complete and crack your first scheduled deadline before cutoff.',
      tier: 'Milestone',
      current: Math.min(crackedDeadlines, 1),
      target: 1,
      unit: 'deadline',
    },
    {
      id: 'ach-deadline-hunter',
      title: 'Deadline Hunter',
      description: 'Crack 5 critical or scheduled deadlines without missing target windows.',
      tier: 'Mastery',
      current: Math.min(crackedDeadlines, 5),
      target: 5,
      unit: 'deadlines',
    },
    {
      id: 'ach-streak-7',
      title: 'Seven-Day Cadence',
      description: 'Maintain at least 30m of logged focus or 1 completed task for 7 straight days.',
      tier: 'Consistency',
      current: Math.min(streakDays, 7),
      target: 7,
      unit: 'days',
    },
    {
      id: 'ach-streak-14',
      title: 'Fortnight Momentum',
      description: 'Sustain unbroken daily execution across a full 14-day sprint cycle.',
      tier: 'Consistency',
      current: Math.min(streakDays, 14),
      target: 14,
      unit: 'days',
    },
    {
      id: 'ach-focus-25',
      title: 'Deep Focus Practitioner',
      description: 'Accumulate 25 hours of focused execution across tracked blocks.',
      tier: 'Mastery',
      current: Math.min(totalFocusHours, 25),
      target: 25,
      unit: 'hours',
    },
    {
      id: 'ach-focus-50',
      title: '50-Hour Flow Builder',
      description: 'Reach 50 cumulative hours of deliberate, distraction-free output.',
      tier: 'Mastery',
      current: Math.min(totalFocusHours, 50),
      target: 50,
      unit: 'hours',
    },
    {
      id: 'ach-task-executor',
      title: 'High-Output Operator',
      description: 'Complete 50 scheduled tasks across Engineering, Learning, and Planning.',
      tier: 'Milestone',
      current: Math.min(effectiveTasksDone, 50),
      target: 50,
      unit: 'tasks',
    },
    {
      id: 'ach-goal-closer',
      title: 'Goal Finisher',
      description: 'Complete 3 custom personal targets in your Achievement Vault.',
      tier: 'Milestone',
      current: Math.min(completedGoals, 3),
      target: 3,
      unit: 'goals',
    },
  ];

  return definitions.map((def) => {
    const progressPercent = Math.min(100, Math.round((def.current / def.target) * 100));
    return {
      ...def,
      unlocked: def.current >= def.target,
      progressPercent,
    };
  });
}
