import {
  CustomGoal,
  DailyProductivityStat,
  DashboardState,
  DeadlineItem,
  TaskCategory,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '../types/dashboard';
import { formatDateISO } from '../utils/dateUtils';

function offsetDateISO(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return formatDateISO(d);
}

function offsetDateTimeISO(daysOffset: number, hour: number, minute: number = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hour, minute, 0, 0);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(hour).padStart(2, '0');
  const min = String(minute).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

export function createSeedState(): DashboardState {
  const today = offsetDateISO(0);
  const yesterday = offsetDateISO(-1);
  const tomorrow = offsetDateISO(1);
  const plus2 = offsetDateISO(2);
  const plus4 = offsetDateISO(4);

  const tasks: TaskItem[] = [
    {
      id: 't-101',
      title: 'Finalize API rate-limiting middleware & unit tests',
      notes: 'Verify sliding window edge cases and benchmark latency under load.',
      category: TaskCategory.Engineering,
      priority: TaskPriority.High,
      status: TaskStatus.Completed,
      dueDate: today,
      scheduledTime: '08:30',
      estimatedMinutes: 90,
      loggedMinutes: 85,
      createdAt: offsetDateTimeISO(-2, 9, 0),
      completedAt: offsetDateTimeISO(0, 10, 5),
    },
    {
      id: 't-102',
      title: 'System Design deep dive: Distributed caching patterns',
      notes: 'Summarize write-through vs write-behind trade-offs in Notion notes.',
      category: TaskCategory.Learning,
      priority: TaskPriority.High,
      status: TaskStatus.InProgress,
      dueDate: today,
      scheduledTime: '11:00',
      estimatedMinutes: 60,
      loggedMinutes: 35,
      createdAt: offsetDateTimeISO(-1, 14, 0),
    },
    {
      id: 't-103',
      title: 'Review sprint backlog and estimate Q4 deliverables',
      notes: 'Align milestone dates with upcoming client release window.',
      category: TaskCategory.Planning,
      priority: TaskPriority.Medium,
      status: TaskStatus.Todo,
      dueDate: today,
      scheduledTime: '14:00',
      estimatedMinutes: 45,
      loggedMinutes: 0,
      createdAt: offsetDateTimeISO(-1, 16, 30),
    },
    {
      id: 't-104',
      title: 'Build analytics export pipeline CSV & JSON serializer',
      notes: 'Ensure tabular date formatting and clean UTF-8 headers.',
      category: TaskCategory.DeepWork,
      priority: TaskPriority.High,
      status: TaskStatus.Todo,
      dueDate: today,
      scheduledTime: '16:30',
      estimatedMinutes: 75,
      loggedMinutes: 0,
      createdAt: offsetDateTimeISO(0, 8, 0),
    },
    {
      id: 't-105',
      title: 'Evening 5km run & mobility stretching routine',
      notes: 'Maintain aerobic base and recovery.',
      category: TaskCategory.Personal,
      priority: TaskPriority.Low,
      status: TaskStatus.Todo,
      dueDate: today,
      scheduledTime: '19:00',
      estimatedMinutes: 45,
      loggedMinutes: 0,
      createdAt: offsetDateTimeISO(0, 7, 30),
    },
    {
      id: 't-106',
      title: 'Refactor PostgreSQL query indexes for telemetry reports',
      notes: 'Target < 25ms p95 execution on 30-day aggregation.',
      category: TaskCategory.Engineering,
      priority: TaskPriority.High,
      status: TaskStatus.Todo,
      dueDate: tomorrow,
      scheduledTime: '09:30',
      estimatedMinutes: 90,
      loggedMinutes: 0,
      createdAt: offsetDateTimeISO(-1, 11, 0),
    },
    {
      id: 't-107',
      title: 'Complete TypeScript generic inference problem set',
      notes: 'Modules 4 and 5 exercises.',
      category: TaskCategory.Learning,
      priority: TaskPriority.Medium,
      status: TaskStatus.Todo,
      dueDate: plus2,
      scheduledTime: '15:00',
      estimatedMinutes: 60,
      loggedMinutes: 0,
      createdAt: offsetDateTimeISO(-2, 18, 0),
    },
    {
      id: 't-108',
      title: 'Audit error boundaries across workspace dashboard routes',
      category: TaskCategory.Engineering,
      priority: TaskPriority.Medium,
      status: TaskStatus.Completed,
      dueDate: yesterday,
      scheduledTime: '10:00',
      estimatedMinutes: 50,
      loggedMinutes: 50,
      createdAt: offsetDateTimeISO(-3, 9, 0),
      completedAt: offsetDateTimeISO(-1, 11, 0),
    },
    {
      id: 't-109',
      title: 'Weekly financial review & savings allocation',
      category: TaskCategory.Personal,
      priority: TaskPriority.Low,
      status: TaskStatus.Todo,
      dueDate: plus4,
      estimatedMinutes: 30,
      loggedMinutes: 0,
      createdAt: offsetDateTimeISO(-1, 20, 0),
    },
  ];

  const deadlines: DeadlineItem[] = [
    {
      id: 'd-201',
      title: 'Core Analytics v2 Production Release',
      description: 'Ship query optimization, export serializer, and regression suite before freeze.',
      category: TaskCategory.Engineering,
      dueAt: offsetDateTimeISO(0, 23, 30),
      cracked: false,
      milestones: [
        { id: 'm-1', title: 'Rate-limiter middleware verified', completed: true },
        { id: 'm-2', title: 'CSV & JSON export serializer ready', completed: false },
        { id: 'm-3', title: 'Zero-downtime staging smoke test', completed: false },
      ],
    },
    {
      id: 'd-202',
      title: 'Distributed Systems Architecture Brief',
      description: 'Deliver written architecture RFC with cache invalidation sequence diagrams.',
      category: TaskCategory.DeepWork,
      dueAt: offsetDateTimeISO(2, 18, 0),
      cracked: false,
      milestones: [
        { id: 'm-4', title: 'Draft consistency model comparison', completed: true },
        { id: 'm-5', title: 'Benchmark read-replica lag metrics', completed: false },
        { id: 'm-6', title: 'Peer review & final sign-off', completed: false },
      ],
    },
    {
      id: 'd-203',
      title: 'Cloud Architecture Certification Mock Exam',
      description: 'Score 85%+ across timed 65-question practice exam and review weak domains.',
      category: TaskCategory.Learning,
      dueAt: offsetDateTimeISO(5, 20, 0),
      cracked: false,
      milestones: [
        { id: 'm-7', title: 'Complete IAM & VPC security labs', completed: true },
        { id: 'm-8', title: 'Take full timed practice exam', completed: false },
      ],
    },
    {
      id: 'd-204',
      title: 'Q4 Personal Operating Roadmap',
      description: 'Lock in weekly focus blocks, skill milestones, and fitness targets.',
      category: TaskCategory.Planning,
      dueAt: offsetDateTimeISO(-1, 18, 0),
      cracked: true,
      crackedAt: offsetDateTimeISO(-1, 16, 20),
      milestones: [
        { id: 'm-9', title: 'Review Q3 velocity metrics', completed: true },
        { id: 'm-10', title: 'Define 3 flagship Q4 outcomes', completed: true },
      ],
    },
    {
      id: 'd-205',
      title: 'Auth Token Rotation Hardening',
      description: 'Implement automatic refresh token revocation and audit logging.',
      category: TaskCategory.Engineering,
      dueAt: offsetDateTimeISO(-4, 17, 0),
      cracked: true,
      crackedAt: offsetDateTimeISO(-4, 14, 45),
      milestones: [
        { id: 'm-11', title: 'Update token store schema', completed: true },
        { id: 'm-12', title: 'Integration tests for replay detection', completed: true },
      ],
    },
  ];

  // 14-day realistic focus & productivity stats ending today
  const seedPattern = [
    { focus: 165, tasks: 3, cracked: 0 },
    { focus: 210, tasks: 4, cracked: 0 },
    { focus: 120, tasks: 2, cracked: 0 },
    { focus: 245, tasks: 5, cracked: 0 },
    { focus: 195, tasks: 4, cracked: 0 },
    { focus: 90, tasks: 2, cracked: 0 },
    { focus: 150, tasks: 3, cracked: 0 },
    { focus: 260, tasks: 5, cracked: 0 },
    { focus: 225, tasks: 4, cracked: 0 },
    { focus: 180, tasks: 3, cracked: 1 },
    { focus: 270, tasks: 6, cracked: 0 },
    { focus: 190, tasks: 4, cracked: 0 },
    { focus: 235, tasks: 5, cracked: 1 },
    { focus: 120, tasks: 1, cracked: 0 }, // Today so far
  ];

  const dailyStats: DailyProductivityStat[] = seedPattern.map((entry, idx) => {
    const offset = idx - (seedPattern.length - 1);
    return {
      date: offsetDateISO(offset),
      focusMinutes: entry.focus,
      tasksCompleted: entry.tasks,
      deadlinesCracked: entry.cracked,
    };
  });

  const customGoals: CustomGoal[] = [
    {
      id: 'g-301',
      title: 'Log 40 Deep Work hours this month',
      category: TaskCategory.DeepWork,
      targetValue: 40,
      currentValue: 28,
      unit: 'hours',
      targetDate: offsetDateISO(6),
      completed: false,
    },
    {
      id: 'g-302',
      title: 'Complete 15 System Design case studies',
      category: TaskCategory.Learning,
      targetValue: 15,
      currentValue: 11,
      unit: 'studies',
      targetDate: offsetDateISO(14),
      completed: false,
    },
    {
      id: 'g-303',
      title: 'Zero missed critical deadlines in November',
      category: TaskCategory.Planning,
      targetValue: 5,
      currentValue: 5,
      unit: 'cracks',
      targetDate: offsetDateISO(6),
      completed: true,
    },
  ];

  return {
    tasks,
    deadlines,
    dailyStats,
    customGoals,
    theme: 'light',
  };
}
