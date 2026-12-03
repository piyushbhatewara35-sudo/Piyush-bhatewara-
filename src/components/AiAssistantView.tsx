import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Send,
  CalendarPlus,
  Lightbulb,
  Check,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  AiSuggestion,
  AutoPlanResponse,
  AutoPlanTask,
  DailyProductivityStat,
  DeadlineItem,
  TaskCategory,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '../types/dashboard';
import { formatTime12h, getDeadlineCountdown, getTodayISO } from '../utils/dateUtils';

interface AiAssistantViewProps {
  authToken: string;
  tasks: TaskItem[];
  deadlines: DeadlineItem[];
  dailyStats: DailyProductivityStat[];
  onApplyPlannedTasks: (tasks: AutoPlanTask[]) => void;
  onQuickAddSuggestedTask: (title: string, category: TaskCategory, minutes: number) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  authToken,
  tasks,
  deadlines,
  dailyStats,
  onApplyPlannedTasks,
  onQuickAddSuggestedTask,
}) => {
  const [activeTab, setActiveTab] = useState<'autoplan' | 'suggestions' | 'chat'>('autoplan');
  const [geminiConnected, setGeminiConnected] = useState<boolean | null>(null);
  const [geminiModel, setGeminiModel] = useState<string>('gemini-4-hydrogen');

  // Auto-plan state
  const [planGoal, setPlanGoal] = useState(
    'Crack my upcoming critical deadlines while balancing deep engineering work and evening recovery'
  );
  const [planStartHour, setPlanStartHour] = useState('09:00');
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [generatedPlan, setGeneratedPlan] = useState<AutoPlanResponse | null>(null);
  const [planApplied, setPlanApplied] = useState(false);

  // Suggestions state
  const [suggestions, setSuggestions] = useState<AiSuggestion[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [suggestionsError, setSuggestionsError] = useState<string | null>(null);
  const [addedSuggestionIdx, setAddedSuggestionIdx] = useState<number[]>([]);

  // Chat state
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hello Piyush! I am connected to your tasks, live deadlines, and focus metrics. Ask me to prioritize today, break down a deadline, or build an automatic plan.',
    },
  ]);

  useEffect(() => {
    fetch('/api/ai/status', {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then((r) => r.json())
      .then((data) => {
        setGeminiConnected(Boolean(data.connected));
        if (data.model) setGeminiModel(data.model);
      })
      .catch(() => setGeminiConnected(false));
  }, [authToken]);

  const contextSummary = useMemo(() => {
    const todayISO = getTodayISO();
    const pendingTasks = tasks.filter((t) => t.status !== TaskStatus.Completed);
    const activeDeadlines = deadlines.filter((d) => !d.cracked);
    const todayStat = dailyStats.find((s) => s.date === todayISO);

    return [
      `Today Date: ${todayISO}`,
      `Today Focus Logged: ${todayStat?.focusMinutes || 0} mins, Completed Today: ${todayStat?.tasksCompleted || 0}`,
      `Pending Tasks (${pendingTasks.length}): ${pendingTasks
        .slice(0, 8)
        .map((t) => `[${t.priority}] ${t.title} (${t.category}, ${t.estimatedMinutes}m, slot ${t.scheduledTime || 'unscheduled'})`)
        .join('; ')}`,
      `Active Deadlines (${activeDeadlines.length}): ${activeDeadlines
        .map((d) => `${d.title} (${getDeadlineCountdown(d.dueAt, false).label})`)
        .join('; ')}`,
    ].join('\n');
  }, [tasks, deadlines, dailyStats]);

  const handleGeneratePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlanLoading(true);
    setPlanError(null);
    setPlanApplied(false);

    try {
      const res = await fetch('/api/ai/auto-plan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          goal: planGoal,
          startHour: planStartHour,
          contextSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPlanError(data.error || 'Failed to generate automatic plan.');
        return;
      }
      setGeneratedPlan(data.plan);
    } catch {
      setPlanError('Network error while connecting to Gemini.');
    } finally {
      setPlanLoading(false);
    }
  };

  const handleFetchSuggestions = async () => {
    setSuggestionsLoading(true);
    setSuggestionsError(null);
    setAddedSuggestionIdx([]);

    try {
      const res = await fetch('/api/ai/suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ contextSummary }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSuggestionsError(data.error || 'Failed to fetch suggestions.');
        return;
      }
      setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
    } catch {
      setSuggestionsError('Network error while connecting to Gemini.');
    } finally {
      setSuggestionsLoading(false);
    }
  };

  const handleSendChat = async (promptOverride?: string) => {
    const text = (promptOverride ?? chatInput).trim();
    if (!text || chatLoading) return;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    if (!promptOverride) setChatInput('');
    setChatLoading(true);
    setChatError(null);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          message: text,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          contextSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setChatError(data.error || 'Assistant failed to respond.');
        return;
      }
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: data.reply },
      ]);
    } catch {
      setChatError('Network error while connecting to Gemini.');
    } finally {
      setChatLoading(false);
    }
  };

  const normalizeCategory = (raw: string): TaskCategory => {
    const values = Object.values(TaskCategory);
    return values.find((v) => v.toLowerCase() === raw.toLowerCase()) || TaskCategory.DeepWork;
  };

  return (
    <div className="space-y-6">
      {/* Gemini Connection Header */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Gemini AI Productivity Assistant
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Model: <span className="font-mono">{geminiModel}</span> ·{' '}
            {geminiConnected === null
              ? 'Checking Gemini connection...'
              : geminiConnected
              ? 'Connected via server API'
              : 'GEMINI_API_KEY required in Settings > Secrets'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          {(
            [
              { id: 'autoplan', label: 'Automatic Plan' },
              { id: 'suggestions', label: 'Smart Suggestions' },
              { id: 'chat', label: 'AI Chat' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* TAB 1: Plan-Oriented Automatic Plan */}
      {activeTab === 'autoplan' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Generate Plan-Oriented Schedule
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 mb-4">
              Describe your target outcome and Gemini will build a time-blocked schedule around your live deadlines.
            </p>

            <form onSubmit={handleGeneratePlan} className="space-y-4">
              <div>
                <label
                  htmlFor="plan-goal"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Planning Goal
                </label>
                <textarea
                  id="plan-goal"
                  rows={3}
                  value={planGoal}
                  onChange={(e) => setPlanGoal(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="plan-start"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Start Time
                </label>
                <input
                  id="plan-start"
                  type="time"
                  value={planStartHour}
                  onChange={(e) => setPlanStartHour(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              {planError && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{planError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={planLoading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {planLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CalendarPlus className="h-4 w-4" />
                )}
                <span>{planLoading ? 'Generating Automatic Plan...' : 'Create Automatic Plan'}</span>
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            {!generatedPlan ? (
              <div className="py-14 text-center">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Ready to build your automatic schedule
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Click &ldquo;Create Automatic Plan&rdquo; to generate non-overlapping focus blocks tailored to your deadlines.
                </p>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {generatedPlan.planTitle}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {generatedPlan.strategySummary}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={planApplied}
                    onClick={() => {
                      onApplyPlannedTasks(generatedPlan.tasks || []);
                      setPlanApplied(true);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      planApplied
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-700'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>{planApplied ? 'Applied to Today’s Schedule' : 'Apply Plan to Schedule'}</span>
                  </button>
                </div>

                <ul className="divide-y divide-slate-100 dark:divide-slate-800 mt-2">
                  {(generatedPlan.tasks || []).map((item, i) => (
                    <li key={`${item.title}-${i}`} className="py-3.5 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.title}
                        </p>
                        {item.notes && (
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {item.notes}
                          </p>
                        )}
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums font-medium text-blue-600 dark:text-blue-400">
                            {formatTime12h(item.scheduledTime)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.priority || TaskPriority.Medium}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{item.estimatedMinutes}m</span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: Smart Suggestions */}
      {activeTab === 'suggestions' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Actionable Productivity Suggestions
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Gemini analyzes your pending tasks, focus gaps, and deadline urgency to propose next moves
              </p>
            </div>
            <button
              type="button"
              onClick={handleFetchSuggestions}
              disabled={suggestionsLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 min-h-[40px] text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {suggestionsLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Lightbulb className="h-4 w-4" />
              )}
              <span>{suggestionsLoading ? 'Analyzing Workspace...' : 'Analyze & Suggest'}</span>
            </button>
          </div>

          {suggestionsError && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{suggestionsError}</span>
            </div>
          )}

          {suggestions.length === 0 ? (
            <div className="py-12 text-center border-t border-slate-100 dark:border-slate-800">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No suggestions generated yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Click &ldquo;Analyze &amp; Suggest&rdquo; to receive tailored execution recommendations.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {suggestions.map((sug, idx) => {
                const isAdded = addedSuggestionIdx.includes(idx);
                return (
                  <div
                    key={`${sug.title}-${idx}`}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-medium text-blue-600 dark:text-blue-400 mb-1">
                        {sug.impactLabel} · {sug.category}
                      </div>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {sug.title}
                      </h4>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {sug.rationale}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                      <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {sug.quickTaskTitle} ({sug.estimatedMinutes}m)
                      </span>
                      <button
                        type="button"
                        disabled={isAdded}
                        onClick={() => {
                          onQuickAddSuggestedTask(
                            sug.quickTaskTitle,
                            normalizeCategory(sug.category),
                            sug.estimatedMinutes || 30
                          );
                          setAddedSuggestionIdx((prev) => [...prev, idx]);
                        }}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                          isAdded
                            ? 'bg-emerald-600 text-white'
                            : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {isAdded ? 'Added' : 'Add Task'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: Interactive AI Chat */}
      {activeTab === 'chat' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col h-[540px]">
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
            {[
              'What should I prioritize in the next 3 hours?',
              'How do I crack my most urgent deadline today?',
              'Suggest a high-focus routine for tomorrow morning',
            ].map((starter) => (
              <button
                key={starter}
                type="button"
                onClick={() => handleSendChat(starter)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                {starter}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-4 py-2.5 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Gemini is thinking...</span>
                </div>
              </div>
            )}
          </div>

          {chatError && (
            <div className="mx-5 mb-2 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {chatError}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendChat();
            }}
            className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask Gemini about your schedule, deadlines, or productivity..."
              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
            <button
              type="submit"
              disabled={!chatInput.trim() || chatLoading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Send</span>
            </button>
          </form>
        </section>
      )}
    </div>
  );
};
