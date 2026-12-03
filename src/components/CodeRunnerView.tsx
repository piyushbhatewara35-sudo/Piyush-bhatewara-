import React, { useRef, useState } from 'react';
import { Play, Trash2, Sparkles, Loader2, Code2 } from 'lucide-react';

interface CodeRunnerViewProps {
  authToken: string;
}

type RunnerMode = 'javascript' | 'html';

const PRESETS: Record<string, { label: string; mode: RunnerMode; code: string }> = {
  algo: {
    label: 'Velocity & Deadline Estimator (JS)',
    mode: 'javascript',
    code: `// Piyush's Sprint Velocity Estimator
const tasks = [
  { name: "Rate Limiter Tests", mins: 45, done: true },
  { name: "Caching RFC", mins: 60, done: false },
  { name: "CSV Export Pipeline", mins: 75, done: false },
];

const remaining = tasks.filter(t => !t.done);
const totalRemainingMins = remaining.reduce((sum, t) => sum + t.mins, 0);

console.log("Remaining tasks:", remaining.length);
console.log("Estimated focus required:", (totalRemainingMins / 60).toFixed(2), "hours");
return { remainingCount: remaining.length, totalRemainingMins };`,
  },
  fibonacci: {
    label: 'Memoized Fibonacci Benchmark (JS)',
    mode: 'javascript',
    code: `function fib(n, memo = {}) {
  if (n <= 1) return n;
  if (memo[n]) return memo[n];
  return (memo[n] = fib(n - 1, memo) + fib(n - 2, memo));
}

for (const n of [10, 20, 35, 45]) {
  console.log(\`fib(\${n}) =\`, fib(n));
}`,
  },
  htmlWidget: {
    label: 'Interactive Countdown Card (HTML)',
    mode: 'html',
    code: `<style>
  body { font-family: system-ui, sans-serif; margin: 0; padding: 24px; background: #0f172a; color: #f8fafc; }
  .card { border: 1px solid #334155; border-radius: 12px; padding: 20px; max-width: 360px; background: #1e293b; }
  h3 { margin: 0 0 8px; font-size: 16px; color: #fbbf24; }
  p { margin: 0 0 14px; font-size: 13px; color: #cbd5e1; }
  button { background: #2563eb; color: #fff; border: 0; border-radius: 8px; padding: 8px 14px; cursor: pointer; font-weight: 600; }
</style>
<div class="card">
  <h3>Focus Sprint Sandbox</h3>
  <p id="status">Ready to start a 25-minute sprint.</p>
  <button onclick="document.getElementById('status').textContent = 'Sprint active at ' + new Date().toLocaleTimeString()">
    Start Quick Check
  </button>
</div>`,
  },
};

export const CodeRunnerView: React.FC<CodeRunnerViewProps> = ({ authToken }) => {
  const [mode, setMode] = useState<RunnerMode>('javascript');
  const [code, setCode] = useState<string>(PRESETS.algo.code);
  const [logs, setLogs] = useState<{ level: string; text: string }[]>([]);
  const [returnVal, setReturnVal] = useState<string | null>(null);
  const [execMs, setExecMs] = useState<number | null>(null);
  const [htmlPreviewSrcDoc, setHtmlPreviewSrcDoc] = useState<string>('');
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const workerRef = useRef<Worker | null>(null);

  const runJavaScriptInWorker = () => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }

    setLogs([]);
    setReturnVal(null);
    setExecMs(null);

    const workerScript = `
      self.onmessage = async (e) => {
        const logs = [];
        const format = (v) => {
          if (typeof v === 'string') return v;
          try { return JSON.stringify(v, null, 2); } catch { return String(v); }
        };
        const console = {
          log: (...args) => logs.push({ level: 'log', text: args.map(format).join(' ') }),
          warn: (...args) => logs.push({ level: 'warn', text: args.map(format).join(' ') }),
          error: (...args) => logs.push({ level: 'error', text: args.map(format).join(' ') }),
        };
        const start = performance.now();
        try {
          const AsyncFn = Object.getPrototypeOf(async function(){}).constructor;
          const fn = new AsyncFn('console', e.data);
          const result = await fn(console);
          const elapsed = Math.round((performance.now() - start) * 100) / 100;
          self.postMessage({ ok: true, logs, result: result !== undefined ? format(result) : null, elapsed });
        } catch (err) {
          const elapsed = Math.round((performance.now() - start) * 100) / 100;
          logs.push({ level: 'error', text: err && err.stack ? err.stack : String(err) });
          self.postMessage({ ok: false, logs, result: null, elapsed });
        }
      };
    `;

    const blob = new Blob([workerScript], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    workerRef.current = worker;

    const timeout = window.setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(url);
      setLogs((prev) => [...prev, { level: 'error', text: 'Execution timed out after 3000ms.' }]);
    }, 3000);

    worker.onmessage = (ev) => {
      window.clearTimeout(timeout);
      URL.revokeObjectURL(url);
      setLogs(ev.data.logs || []);
      setReturnVal(ev.data.result ?? null);
      setExecMs(ev.data.elapsed ?? null);
      worker.terminate();
      workerRef.current = null;
    };

    worker.postMessage(code);
  };

  const handleRun = () => {
    if (mode === 'javascript') {
      runJavaScriptInWorker();
    } else {
      const start = performance.now();
      setHtmlPreviewSrcDoc(code);
      setExecMs(Math.round((performance.now() - start) * 100) / 100);
    }
  };

  const handleAskGemini = async () => {
    setAiLoading(true);
    setAiError(null);
    const combinedOutput =
      mode === 'javascript'
        ? logs.map((l) => `[${l.level}] ${l.text}`).join('\n') +
          (returnVal ? `\nReturn: ${returnVal}` : '')
        : 'HTML/CSS/JS live preview rendered';

    try {
      const res = await fetch('/api/ai/code-assist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          language: mode,
          code,
          output: combinedOutput,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'Failed to analyze code.');
        return;
      }
      setAiAnalysis(data.analysis);
    } catch {
      setAiError('Network error while asking Gemini.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setMode('javascript')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'javascript'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              JavaScript Runner
            </button>
            <button
              type="button"
              onClick={() => setMode('html')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'html'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              HTML / CSS Sandbox
            </button>
          </div>

          <select
            aria-label="Load code preset"
            onChange={(e) => {
              const p = PRESETS[e.target.value];
              if (!p) return;
              setMode(p.mode);
              setCode(p.code);
              setLogs([]);
              setReturnVal(null);
              setAiAnalysis(null);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="">Load Starter Snippet...</option>
            {Object.entries(PRESETS).map(([key, item]) => (
              <option key={key} value={key}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCode('');
              setLogs([]);
              setReturnVal(null);
              setHtmlPreviewSrcDoc('');
              setAiAnalysis(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>

          <button
            type="button"
            onClick={handleAskGemini}
            disabled={aiLoading || !code.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
          >
            {aiLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            )}
            <span>Ask Gemini</span>
          </button>

          <button
            type="button"
            onClick={handleRun}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Run Code</span>
          </button>
        </div>
      </section>

      {/* Editor + Output Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
              <Code2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              Editor ({mode === 'javascript' ? 'Isolated Worker JS' : 'Sandboxed HTML'})
            </span>
            <span className="font-mono tabular-nums">{code.split('\n').length} lines</span>
          </div>
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            aria-label="Code editor"
            className="w-full flex-1 min-h-[360px] p-4 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed focus:outline-none resize-y"
          />
        </section>

        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {mode === 'javascript' ? 'Console Output' : 'Sandboxed Preview'}
            </span>
            {execMs !== null && (
              <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {execMs} ms
              </span>
            )}
          </div>

          {mode === 'javascript' ? (
            <div className="flex-1 min-h-[360px] p-4 bg-slate-950 text-slate-200 font-mono text-xs space-y-2 overflow-y-auto">
              {logs.length === 0 && returnVal === null ? (
                <p className="text-slate-500">Click &ldquo;Run Code&rdquo; to execute inside an isolated Web Worker.</p>
              ) : (
                <>
                  {logs.map((entry, idx) => (
                    <div
                      key={idx}
                      className={`whitespace-pre-wrap break-words ${
                        entry.level === 'error'
                          ? 'text-red-400'
                          : entry.level === 'warn'
                          ? 'text-amber-300'
                          : 'text-slate-200'
                      }`}
                    >
                      {entry.text}
                    </div>
                  ))}
                  {returnVal !== null && (
                    <div className="pt-2 border-t border-slate-800 text-emerald-400 whitespace-pre-wrap">
                      → {returnVal}
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            <iframe
              title="Sandboxed HTML preview"
              sandbox="allow-scripts"
              srcDoc={htmlPreviewSrcDoc || '<p style="font-family:sans-serif;color:#64748b;padding:16px">Click Run Code to render preview.</p>'}
              className="w-full flex-1 min-h-[360px] bg-white border-0"
            />
          )}
        </section>
      </div>

      {/* Gemini AI Code Review Panel */}
      {(aiAnalysis || aiError) && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Gemini Code Analysis
            </h3>
          </div>
          {aiError ? (
            <p className="text-xs text-red-600 dark:text-red-400">{aiError}</p>
          ) : (
            <div className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
              {aiAnalysis}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
