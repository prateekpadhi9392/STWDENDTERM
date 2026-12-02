import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const VALID_CATEGORIES = new Set([
  'Food',
  'Hostel',
  'Books',
  'Entertainment',
  'Others',
]);

interface AdvisorCategoryBreakdown {
  category: string;
  total: number;
  count: number;
  sharePct: number;
}

interface AdvisorContext {
  monthLabel: string;
  totalSpent: number;
  previousMonthSpent: number;
  monthlyBudget: number | null;
  transactionCount: number;
  avgDailySpending: number;
  remainingDays: number;
  categories: AdvisorCategoryBreakdown[];
  recentExpenses: { date: string; category: string; amount: number }[];
}

interface AdvisorHistoryItem {
  role: 'user' | 'model';
  text: string;
}

function createGeminiClient(apiKey: string) {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildFinancialSnapshot(ctx: AdvisorContext): string {
  return `Student Financial Snapshot (${ctx.monthLabel}):
- Total Spent This Month: ₹${Number(ctx.totalSpent || 0).toLocaleString('en-IN')}
- Previous Month Spend: ₹${Number(ctx.previousMonthSpent || 0).toLocaleString('en-IN')}
- Monthly Budget Cap: ${ctx.monthlyBudget && ctx.monthlyBudget > 0 ? `₹${ctx.monthlyBudget.toLocaleString('en-IN')}` : 'Not set'}
- Remaining Budget: ${ctx.monthlyBudget && ctx.monthlyBudget > 0 ? `₹${(ctx.monthlyBudget - ctx.totalSpent).toLocaleString('en-IN')}` : 'N/A'}
- Transactions Count: ${Number(ctx.transactionCount || 0)}
- Average Daily Spending: ₹${Math.round(Number(ctx.avgDailySpending || 0)).toLocaleString('en-IN')}/day
- Remaining Days in Period: ${Number(ctx.remainingDays || 1)}
- Category Breakdown: ${(ctx.categories || [])
    .map(
      (c) =>
        `${c.category}: ₹${Number(c.total).toLocaleString('en-IN')} (${Number(c.sharePct).toFixed(1)}%, ${c.count} entries)`,
    )
    .join(' | ')}
- Recent Transactions: ${(ctx.recentExpenses || [])
    .slice(0, 10)
    .map((e) => `${e.date} ${e.category} ₹${Number(e.amount).toLocaleString('en-IN')}`)
    .join('; ') || 'None yet'}`;
}

async function synthesizeSpeechWav(
  ai: GoogleGenAI,
  text: string,
): Promise<string | null> {
  const cleanText = text.trim().slice(0, 600);
  if (!cleanText) return null;

  const ttsResponse = await ai.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: cleanText,
            speechMetadata: {
              style: 'Warm, articulate, calm student financial advisor',
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
    },
  });

  const base64Audio =
    ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  return typeof base64Audio === 'string' && base64Audio.length > 0
    ? base64Audio
    : null;
}

function handleGeminiError(
  err: unknown,
  res: express.Response,
  fallbackMessage: string,
) {
  const message = err instanceof Error ? err.message : fallbackMessage;
  console.error('Gemini API error:', message);

  if (
    message.includes('403') ||
    message.includes('PERMISSION_DENIED') ||
    message.includes('API_KEY_INVALID')
  ) {
    res.status(403).json({
      error: 'Invalid or unauthorized Gemini API key. Check Settings > Secrets.',
    });
    return;
  }
  if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
    res.status(429).json({
      error: 'AI service rate limit reached. Please wait a moment and try again.',
    });
    return;
  }

  res.status(500).json({ error: message });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.post('/api/advisor', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      question?: unknown;
      context?: AdvisorContext;
      history?: AdvisorHistoryItem[];
    };

    const question =
      typeof body?.question === 'string' ? body.question.trim() : '';
    if (!question || question.length > 800) {
      res.status(400).json({
        error: 'Please enter a valid question (1–800 characters).',
      });
      return;
    }

    const ctx = body?.context;
    if (!ctx || typeof ctx.monthLabel !== 'string') {
      res.status(400).json({ error: 'Missing student financial context.' });
      return;
    }

    const ai = createGeminiClient(apiKey);

    const systemInstruction = `You are CAMPUS FIN, an AI Financial Advisor for a Bennett University hostel student in Greater Noida, India.
Always use Indian Rupees (₹) with Indian comma formatting (e.g., ₹1,250 or ₹12,500).
Be concise, practical, encouraging, and grounded strictly in the student's provided monthly financial figures below—never invent transactions or figures not in the data.
Give concrete, actionable campus-relevant advice (mess vs night canteen/tuck shop, Pari Chowk travel, books/printouts, weekend outings, daily allowance pacing).
Keep responses under 160 words using clear short paragraphs or crisp bullet points without markdown clutter like ### headers.

${buildFinancialSnapshot(ctx)}`;

    const historyItems = Array.isArray(body.history)
      ? body.history
          .slice(-6)
          .filter(
            (item) =>
              item &&
              (item.role === 'user' || item.role === 'model') &&
              typeof item.text === 'string' &&
              item.text.trim().length > 0,
          )
      : [];

    const contents = [
      ...historyItems.map((h) => ({
        role: h.role,
        parts: [{ text: h.text }],
      })),
      {
        role: 'user' as const,
        parts: [{ text: question }],
      },
    ];

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const reply = (response.text ?? '').trim();
      if (!reply) {
        res.status(502).json({
          error: 'The AI advisor returned an empty response. Please try again.',
        });
        return;
      }

      res.json({ reply });
    } catch (err: unknown) {
      handleGeminiError(err, res, 'Failed to reach Gemini AI service.');
    }
  });

  app.post('/api/voice-assistant', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      audioBase64?: unknown;
      mimeType?: unknown;
      transcript?: unknown;
      todayISO?: unknown;
      speakReply?: unknown;
      context?: AdvisorContext;
      history?: AdvisorHistoryItem[];
    };

    const ctx = body?.context;
    if (!ctx || typeof ctx.monthLabel !== 'string') {
      res.status(400).json({ error: 'Missing student financial context.' });
      return;
    }

    const todayISO =
      typeof body?.todayISO === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayISO)
        ? body.todayISO
        : new Date().toISOString().slice(0, 10);

    const speakReply = body?.speakReply !== false;
    const ai = createGeminiClient(apiKey);

    try {
      let transcript =
        typeof body?.transcript === 'string' ? body.transcript.trim() : '';

      if (!transcript && typeof body?.audioBase64 === 'string' && body.audioBase64.length > 0) {
        const rawMime =
          typeof body?.mimeType === 'string' && body.mimeType.startsWith('audio/')
            ? body.mimeType.split(';')[0]
            : 'audio/webm';

        const transcribeRes = await ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: rawMime,
                  data: body.audioBase64,
                },
              },
              {
                text: 'Transcribe the student voice command clearly into plain English text. Preserve Indian Rupee amounts and numbers as digits (e.g., 180 or 15000). Return only the transcript.',
              },
            ],
          },
        });

        transcript = (transcribeRes.text ?? '').trim();
      }

      if (!transcript) {
        res.status(400).json({
          error: 'Could not detect speech. Please speak clearly or type your command.',
        });
        return;
      }

      const systemInstruction = `You are CAMPUS FIN Voice Assistant for a Bennett University hostel student in Greater Noida, India.
Today's date is ${todayISO}.
Always respond naturally as spoken conversation (no markdown bullets, no asterisks, no headers, under 85 words). Always say rupee amounts naturally (e.g., ₹1,250).
Ground all financial numbers strictly in the student's live data below.

You can also detect executable voice commands:
1. "add_expense": when the user asks to log, add, record, or spent an amount in a category (Food, Hostel, Books, Entertainment, Others). Extract expenseAmount (> 0), expenseCategory (one of Food, Hostel, Books, Entertainment, Others), and expenseDate (YYYY-MM-DD, defaulting to ${todayISO} if "today" or omitted).
2. "set_budget": when the user asks to set or update their monthly budget cap. Extract budgetAmount (> 0).
3. "filter_category": when the user asks to view/filter expenses by a category (Food, Hostel, Books, Entertainment, Others, or All). Extract filterCategory.
4. "none": for questions, spending summaries, or financial advice.

${buildFinancialSnapshot(ctx)}`;

      const historyItems = Array.isArray(body.history)
        ? body.history
            .slice(-4)
            .filter(
              (item) =>
                item &&
                (item.role === 'user' || item.role === 'model') &&
                typeof item.text === 'string' &&
                item.text.trim().length > 0,
            )
        : [];

      const intentRes = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          ...historyItems.map((h) => ({
            role: h.role,
            parts: [{ text: h.text }],
          })),
          {
            role: 'user' as const,
            parts: [{ text: transcript.slice(0, 800) }],
          },
        ],
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Concise natural spoken reply in Indian Rupees.',
              },
              actionType: {
                type: Type.STRING,
                description: 'One of: none, add_expense, set_budget, filter_category',
              },
              expenseDate: {
                type: Type.STRING,
                description: 'YYYY-MM-DD date if actionType is add_expense.',
              },
              expenseCategory: {
                type: Type.STRING,
                description: 'Food, Hostel, Books, Entertainment, or Others.',
              },
              expenseAmount: {
                type: Type.NUMBER,
                description: 'Positive amount in INR if actionType is add_expense.',
              },
              budgetAmount: {
                type: Type.NUMBER,
                description: 'Positive monthly budget cap in INR if actionType is set_budget.',
              },
              filterCategory: {
                type: Type.STRING,
                description: 'Category filter if actionType is filter_category.',
              },
            },
            required: ['reply', 'actionType'],
          },
        },
      });

      const parsed = JSON.parse((intentRes.text ?? '{}').trim()) as {
        reply?: string;
        actionType?: string;
        expenseDate?: string;
        expenseCategory?: string;
        expenseAmount?: number;
        budgetAmount?: number;
        filterCategory?: string;
      };

      const reply = (parsed.reply ?? '').trim();
      if (!reply) {
        res.status(502).json({ error: 'Voice assistant returned an empty reply.' });
        return;
      }

      let action:
        | { type: 'none' }
        | { type: 'add_expense'; date: string; category: string; amount: number }
        | { type: 'set_budget'; amount: number }
        | { type: 'filter_category'; category: string } = { type: 'none' };

      if (
        parsed.actionType === 'add_expense' &&
        typeof parsed.expenseAmount === 'number' &&
        Number.isFinite(parsed.expenseAmount) &&
        parsed.expenseAmount > 0 &&
        parsed.expenseAmount <= 10000000
      ) {
        const category = VALID_CATEGORIES.has(parsed.expenseCategory ?? '')
          ? parsed.expenseCategory!
          : 'Others';
        const date =
          typeof parsed.expenseDate === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(parsed.expenseDate)
            ? parsed.expenseDate
            : todayISO;
        action = {
          type: 'add_expense',
          date,
          category,
          amount: Math.round(parsed.expenseAmount * 100) / 100,
        };
      } else if (
        parsed.actionType === 'set_budget' &&
        typeof parsed.budgetAmount === 'number' &&
        Number.isFinite(parsed.budgetAmount) &&
        parsed.budgetAmount > 0 &&
        parsed.budgetAmount <= 10000000
      ) {
        action = {
          type: 'set_budget',
          amount: Math.round(parsed.budgetAmount),
        };
      } else if (
        parsed.actionType === 'filter_category' &&
        (parsed.filterCategory === 'All' ||
          VALID_CATEGORIES.has(parsed.filterCategory ?? ''))
      ) {
        action = {
          type: 'filter_category',
          category: parsed.filterCategory!,
        };
      }

      let audioBase64: string | null = null;
      let ttsWarning: string | undefined;
      if (speakReply) {
        try {
          audioBase64 = await synthesizeSpeechWav(ai, reply);
        } catch (ttsErr) {
          ttsWarning =
            ttsErr instanceof Error ? ttsErr.message : 'Speech synthesis unavailable.';
          console.warn('Gemini TTS skipped:', ttsWarning);
        }
      }

      res.json({
        transcript,
        reply,
        action,
        audioBase64,
        audioMimeType: audioBase64 ? 'audio/wav' : null,
        ttsWarning,
      });
    } catch (err: unknown) {
      handleGeminiError(err, res, 'Voice assistant request failed.');
    }
  });

  app.post('/api/tts', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as { text?: unknown };
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    if (!text) {
      res.status(400).json({ error: 'Missing text for speech synthesis.' });
      return;
    }

    try {
      const ai = createGeminiClient(apiKey);
      const audioBase64 = await synthesizeSpeechWav(ai, text);
      if (!audioBase64) {
        res.status(502).json({ error: 'Speech generation returned empty audio.' });
        return;
      }
      res.json({ audioBase64, audioMimeType: 'audio/wav' });
    } catch (err: unknown) {
      handleGeminiError(err, res, 'Failed to synthesize voice audio.');
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BENNETT CAMPUS server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
