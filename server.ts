import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { NextFunction, Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const MODEL_NAME = 'gemini-4-hydrogen';

interface OtpRecord {
  otpHash: Buffer;
  salt: string;
  expiresAt: number;
  attempts: number;
  displayName: string;
}

interface SessionPayload {
  sub: string;
  name: string;
  iat: number;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  user?: SessionPayload;
}

const otpStore = new Map<string, OtpRecord>();

function normalizePhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\s\-().]/g, '');
  const digitsOnly = cleaned.startsWith('+') ? cleaned.slice(1) : cleaned;
  if (!/^\d{10,15}$/.test(digitsOnly)) return null;
  if (cleaned.startsWith('+')) return `+${digitsOnly}`;
  if (digitsOnly.length === 10) return `+91${digitsOnly}`;
  return `+${digitsOnly}`;
}

function signToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.sub || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in with your mobile number.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.user = payload;
  next();
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Gemini API key error. Please verify your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Gemini rate limit reached. Please wait a moment before retrying.',
    };
  }
  return {
    status: 502,
    message: `Gemini request failed: ${msg}`,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  // Clean expired OTPs periodically
  setInterval(() => {
    const now = Date.now();
    for (const [key, val] of otpStore.entries()) {
      if (val.expiresAt < now) otpStore.delete(key);
    }
  }, 60_000).unref();

  /* ---------------- Auth Routes (Mobile Number + OTP) ---------------- */
  app.post('/api/auth/request-otp', (req: Request, res: Response) => {
    const normalizedPhone = normalizePhone(req.body?.phone);
    if (!normalizedPhone) {
      res.status(400).json({ error: 'Enter a valid 10 to 15 digit mobile number.' });
      return;
    }

    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const displayName = rawName ? rawName.slice(0, 60) : 'Piyush Bhatewara';

    const otp = String(crypto.randomInt(100000, 999999));
    const salt = crypto.randomBytes(16).toString('hex');
    const otpHash = crypto.scryptSync(otp, salt, 32);

    if (otpStore.size > 500) {
      const firstKey = otpStore.keys().next().value;
      if (firstKey) otpStore.delete(firstKey);
    }

    otpStore.set(normalizedPhone, {
      otpHash,
      salt,
      expiresAt: Date.now() + 5 * 60 * 1000,
      attempts: 0,
      displayName,
    });

    res.json({
      ok: true,
      phone: normalizedPhone,
      expiresInSeconds: 300,
      previewOtp: otp,
    });
  });

  app.post('/api/auth/verify-otp', (req: Request, res: Response) => {
    const normalizedPhone = normalizePhone(req.body?.phone);
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';

    if (!normalizedPhone || !/^\d{6}$/.test(otp)) {
      res.status(400).json({ error: 'Valid mobile number and 6-digit OTP are required.' });
      return;
    }

    const record = otpStore.get(normalizedPhone);
    if (!record) {
      res.status(400).json({ error: 'No active OTP found for this mobile number. Request a new code.' });
      return;
    }

    if (Date.now() > record.expiresAt) {
      otpStore.delete(normalizedPhone);
      res.status(400).json({ error: 'OTP expired. Please request a new code.' });
      return;
    }

    if (record.attempts >= 5) {
      otpStore.delete(normalizedPhone);
      res.status(429).json({ error: 'Too many incorrect attempts. Please request a new OTP.' });
      return;
    }

    const candidateHash = crypto.scryptSync(otp, record.salt, 32);
    const matches =
      candidateHash.length === record.otpHash.length &&
      crypto.timingSafeEqual(candidateHash, record.otpHash);

    if (!matches) {
      record.attempts += 1;
      res.status(401).json({ error: 'Incorrect OTP code. Please check and try again.' });
      return;
    }

    otpStore.delete(normalizedPhone);

    const now = Date.now();
    const payload: SessionPayload = {
      sub: normalizedPhone,
      name: record.displayName,
      iat: now,
      exp: now + 24 * 60 * 60 * 1000,
    };

    const token = signToken(payload);
    res.json({
      ok: true,
      token,
      user: {
        phone: payload.sub,
        name: payload.name,
      },
    });
  });

  app.get('/api/auth/session', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({
      authenticated: true,
      user: {
        phone: req.user!.sub,
        name: req.user!.name,
      },
    });
  });

  /* ---------------- Gemini AI Endpoints ---------------- */
  app.get('/api/ai/status', requireAuth, (_req: Request, res: Response) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_API_KEY?.trim() !== 'MY_GEMINI_API_KEY'
    );
    res.json({
      connected: hasKey,
      model: MODEL_NAME,
    });
  });

  app.post('/api/ai/chat', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message || message.length > 4000) {
      res.status(400).json({ error: 'Provide a message between 1 and 4000 characters.' });
      return;
    }

    const contextSummary =
      typeof req.body?.contextSummary === 'string'
        ? req.body.contextSummary.slice(0, 4000)
        : '';

    const history = Array.isArray(req.body?.history)
      ? req.body.history
          .slice(-8)
          .filter(
            (m: unknown): m is { role: 'user' | 'assistant'; text: string } =>
              Boolean(m) &&
              typeof (m as { text?: unknown }).text === 'string' &&
              ((m as { role?: unknown }).role === 'user' ||
                (m as { role?: unknown }).role === 'assistant')
          )
          .map((m: { role: 'user' | 'assistant'; text: string }) =>
            `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text.slice(0, 1000)}`
          )
          .join('\n')
      : '';

    try {
      const prompt = [
        contextSummary ? `Workspace Context:\n${contextSummary}` : '',
        history ? `Recent Conversation:\n${history}` : '',
        `Current Request from ${req.user?.name || 'Piyush Bhatewara'}:\n${message}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'You are Piyush Bhatewara’s dedicated AI Productivity & Engineering Assistant inside his personal dashboard. Be concise, practical, plan-oriented, and action-focused. Use clear bullet points and exact time blocks when giving advice.',
        },
      });

      res.json({
        reply: response.text || 'No response generated.',
        model: MODEL_NAME,
      });
    } catch (err) {
      const mapped = extractGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/auto-plan', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const goalPrompt =
      typeof req.body?.goal === 'string' && req.body.goal.trim()
        ? req.body.goal.trim().slice(0, 1200)
        : 'Build an optimal, plan-oriented schedule for today balancing critical deadlines, deep work, and recovery.';
    const startHour =
      typeof req.body?.startHour === 'string' && /^\d{2}:\d{2}$/.test(req.body.startHour)
        ? req.body.startHour
        : '09:00';
    const contextSummary =
      typeof req.body?.contextSummary === 'string'
        ? req.body.contextSummary.slice(0, 3500)
        : '';

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Generate a structured, realistic, plan-oriented daily action schedule starting around ${startHour}.\nGoal: ${goalPrompt}\n\nExisting Workspace State:\n${contextSummary}`,
        config: {
          systemInstruction:
            'You are an executive planner creating an automatic time-blocked schedule for Piyush Bhatewara. Create 4 to 6 concrete, non-overlapping tasks using valid 24h HH:mm times, realistic durations (25 to 90 minutes), and clear notes. Categories must be one of: Engineering, Learning, Deep Work, Planning, Personal. Priorities must be one of: High, Medium, Low.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              planTitle: { type: Type.STRING },
              strategySummary: { type: Type.STRING },
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    category: { type: Type.STRING },
                    priority: { type: Type.STRING },
                    scheduledTime: { type: Type.STRING },
                    estimatedMinutes: { type: Type.INTEGER },
                    notes: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      res.json({ plan: parsed, model: MODEL_NAME });
    } catch (err) {
      const mapped = extractGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/suggestions', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const contextSummary =
      typeof req.body?.contextSummary === 'string'
        ? req.body.contextSummary.slice(0, 4000)
        : '';

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Analyze Piyush Bhatewara's current schedule, pending tasks, deadlines, and focus data, and propose 4 sharp, high-leverage suggestions.\n\nWorkspace Data:\n${contextSummary}`,
        config: {
          systemInstruction:
            'Generate 4 concrete productivity & deadline-cracking suggestions. Each suggestion should include a suggested quick task that Piyush can add with one click. Categories must be one of: Engineering, Learning, Deep Work, Planning, Personal.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                    impactLabel: { type: Type.STRING },
                    quickTaskTitle: { type: Type.STRING },
                    category: { type: Type.STRING },
                    estimatedMinutes: { type: Type.INTEGER },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ suggestions: parsed.suggestions || [], model: MODEL_NAME });
    } catch (err) {
      const mapped = extractGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/code-assist', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const code = typeof req.body?.code === 'string' ? req.body.code.slice(0, 8000) : '';
    const language = typeof req.body?.language === 'string' ? req.body.language.slice(0, 30) : 'javascript';
    const output = typeof req.body?.output === 'string' ? req.body.output.slice(0, 2000) : '';
    const question =
      typeof req.body?.question === 'string' && req.body.question.trim()
        ? req.body.question.trim().slice(0, 1000)
        : 'Review this code, explain what it does, and suggest improvements or edge-case fixes.';

    if (!code.trim()) {
      res.status(400).json({ error: 'Provide code in the editor before asking Gemini.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Language: ${language}\nQuestion: ${question}\n\nCode:\n\`\`\`${language}\n${code}\n\`\`\`\n\nRunner Output:\n${output || '(no output yet)'}`,
        config: {
          systemInstruction:
            'You are a senior software engineer helping Piyush Bhatewara inside his dashboard Code Runner. Give crisp, actionable feedback, bug fixes, and improved code snippets.',
        },
      });

      res.json({
        analysis: response.text || 'No analysis returned.',
        model: MODEL_NAME,
      });
    } catch (err) {
      const mapped = extractGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  /* ---------------- Vite / Static Serving ---------------- */
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true as const,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
