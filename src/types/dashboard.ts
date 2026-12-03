export enum TaskCategory {
  Engineering = 'Engineering',
  Learning = 'Learning',
  DeepWork = 'Deep Work',
  Planning = 'Planning',
  Personal = 'Personal',
}

export enum TaskPriority {
  High = 'High',
  Medium = 'Medium',
  Low = 'Low',
}

export enum TaskStatus {
  Todo = 'Todo',
  InProgress = 'In Progress',
  Completed = 'Completed',
}

export interface TaskItem {
  id: string;
  title: string;
  notes?: string;
  category: TaskCategory;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string; // YYYY-MM-DD
  scheduledTime?: string; // HH:mm (24h)
  estimatedMinutes: number;
  loggedMinutes: number;
  createdAt: string;
  completedAt?: string;
}

export interface DeadlineMilestone {
  id: string;
  title: string;
  completed: boolean;
}

export interface DeadlineItem {
  id: string;
  title: string;
  description: string;
  category: TaskCategory;
  dueAt: string; // ISO datetime YYYY-MM-DDTHH:mm
  cracked: boolean;
  crackedAt?: string;
  milestones: DeadlineMilestone[];
}

export interface DailyProductivityStat {
  date: string; // YYYY-MM-DD
  focusMinutes: number;
  tasksCompleted: number;
  deadlinesCracked: number;
}

export interface CustomGoal {
  id: string;
  title: string;
  category: TaskCategory;
  targetValue: number;
  currentValue: number;
  unit: string;
  targetDate: string;
  completed: boolean;
}

export interface AchievementComputed {
  id: string;
  title: string;
  description: string;
  tier: 'Milestone' | 'Mastery' | 'Consistency';
  current: number;
  target: number;
  unit: string;
  unlocked: boolean;
  progressPercent: number;
}

export interface DeadlineNotification {
  id: string;
  deadlineId: string;
  title: string;
  message: string;
  level: 'overdue' | 'critical' | 'warning' | 'info';
  createdAt: string;
  read: boolean;
}

export interface AuthUser {
  phone: string;
  name: string;
}

export interface AutoPlanTask {
  title: string;
  category: string;
  priority: string;
  scheduledTime: string;
  estimatedMinutes: number;
  notes?: string;
}

export interface AutoPlanResponse {
  planTitle: string;
  strategySummary: string;
  tasks: AutoPlanTask[];
}

export interface AiSuggestion {
  title: string;
  rationale: string;
  impactLabel: string;
  quickTaskTitle: string;
  category: string;
  estimatedMinutes: number;
}

export type NavSection =
  | 'overview'
  | 'schedule'
  | 'deadlines'
  | 'analytics'
  | 'achievements'
  | 'assistant'
  | 'coderunner'
  | 'sheets';

export interface SheetConnectionMeta {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  connectionMode: 'created' | 'url' | 'drive';
  lastSyncedAt?: string;
}

export interface SheetTabStats {
  tabName: string;
  exists: boolean;
  rowCount: number;
}

export interface DashboardState {
  tasks: TaskItem[];
  deadlines: DeadlineItem[];
  dailyStats: DailyProductivityStat[];
  customGoals: CustomGoal[];
  theme: 'light' | 'dark';
}
