import { FormEvent, useMemo, useRef, useState } from 'react';
import { Compass, Mic, Send, ShieldAlert, Sparkles, Volume2 } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  Expense,
  formatINR,
  formatMonthLabel,
  getCurrentMonthISO,
  getDaysInMonth,
} from '../types/expense';

interface AdvisorMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
}

interface CampusFinPanelProps {
  selectedMonth: string;
  monthExpenses: Expense[];
  previousMonthSpent: number;
  totalSpent: number;
  avgDailySpending: number;
  monthlyBudget: number | null;
  onOpenBudgetEditor: () => void;
  onOpenVoiceAssistant: () => void;
}

const SUGGESTED_PROMPTS = [
  'Analyze my spending this month',
  'How can I cut food & canteen costs?',
  'Will I stay within my monthly budget?',
  'Give me a weekly ₹ savings plan',
];

export function CampusFinPanel({
  selectedMonth,
  monthExpenses,
  previousMonthSpent,
  totalSpent,
  avgDailySpending,
  monthlyBudget,
  onOpenBudgetEditor,
  onOpenVoiceAssistant,
}: CampusFinPanelProps) {
  const daysInMonth = useMemo(() => getDaysInMonth(selectedMonth), [selectedMonth]);
  const isCurrentMonth = selectedMonth === getCurrentMonthISO();
  const todayDay = new Date().getDate();
  const remainingDays = isCurrentMonth ? Math.max(1, daysInMonth - todayDay + 1) : daysInMonth;
  const monthLabel = formatMonthLabel(selectedMonth);

  const [simulatedDailyCap, setSimulatedDailyCap] = useState<number>(300);

  // AI Advisor Chat State
  const [messages, setMessages] = useState<AdvisorMessage[]>([]);
  const [questionInput, setQuestionInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [emblemFailed, setEmblemFailed] = useState(false);
  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);

  const categoryBreakdown = useMemo(() => {
    return EXPENSE_CATEGORIES.map((cat) => {
      const items = monthExpenses.filter((e) => e.category === cat);
      const total = items.reduce((s, e) => s + e.amount, 0);
      const sharePct = totalSpent > 0 ? (total / totalSpent) * 100 : 0;
      return {
        category: cat,
        total,
        count: items.length,
        sharePct,
      };
    });
  }, [monthExpenses, totalSpent]);

  const analysis = useMemo(() => {
    if (monthExpenses.length === 0) {
      return null;
    }

    const sortedCats = [...categoryBreakdown].sort((a, b) => b.total - a.total);
    const topCategory = sortedCats[0];
    const largestExpense = [...monthExpenses].sort((a, b) => b.amount - a.amount)[0];

    let weekendSpend = 0;
    let weekdaySpend = 0;
    for (const e of monthExpenses) {
      const [y, m, d] = e.date.split('-').map(Number);
      const dayOfWeek = new Date(y, m - 1, d).getDay();
      if (dayOfWeek === 0 || dayOfWeek === 6) weekendSpend += e.amount;
      else weekdaySpend += e.amount;
    }

    const hasBudget = monthlyBudget !== null && monthlyBudget > 0;
    const budgetRatio = hasBudget ? totalSpent / monthlyBudget : 0;
    const remaining = hasBudget ? monthlyBudget - totalSpent : 0;
    const safeDaily = hasBudget && remaining > 0 ? remaining / remainingDays : 0;

    return {
      topCategory,
      largestExpense,
      weekendSpend,
      weekdaySpend,
      hasBudget,
      budgetRatio,
      remaining,
      safeDaily,
    };
  }, [monthExpenses, categoryBreakdown, monthlyBudget, totalSpent, remainingDays]);

  const projectedAdditional = simulatedDailyCap * remainingDays;
  const projectedMonthTotal = totalSpent + projectedAdditional;
  const projectedDiff =
    monthlyBudget && monthlyBudget > 0
      ? monthlyBudget - projectedMonthTotal
      : null;

  const askAdvisor = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || aiLoading) return;

    setAiError('');
    setAiLoading(true);

    const userMsg: AdvisorMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setQuestionInput('');

    try {
      const res = await fetch('/api/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: clean,
          history: messages.map((m) => ({ role: m.role, text: m.text })),
          context: {
            monthLabel,
            totalSpent,
            previousMonthSpent,
            monthlyBudget,
            transactionCount: monthExpenses.length,
            avgDailySpending,
            remainingDays,
            categories: categoryBreakdown,
            recentExpenses: monthExpenses.slice(0, 10).map((e) => ({
              date: e.date,
              category: e.category,
              amount: e.amount,
            })),
          },
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'Unable to get AI advisor response.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: data.reply!,
        },
      ]);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Unable to reach AI advisor.',
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmitQuestion = (e: FormEvent) => {
    e.preventDefault();
    void askAdvisor(questionInput);
  };

  const handleSpeakMessage = async (msg: AdvisorMessage) => {
    if (ttsAudioRef.current) {
      ttsAudioRef.current.pause();
      ttsAudioRef.current = null;
    }
    if (speakingMsgId === msg.id) {
      setSpeakingMsgId(null);
      return;
    }

    setSpeakingMsgId(msg.id);
    setAiError('');
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: msg.text }),
      });
      const data = (await res.json()) as { audioBase64?: string; error?: string };
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'Voice playback unavailable.');
      }
      const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
      ttsAudioRef.current = audio;
      audio.onended = () => {
        setSpeakingMsgId(null);
        ttsAudioRef.current = null;
      };
      audio.onerror = () => {
        setSpeakingMsgId(null);
        ttsAudioRef.current = null;
      };
      await audio.play();
    } catch (err) {
      setSpeakingMsgId(null);
      setAiError(err instanceof Error ? err.message : 'Unable to play voice audio.');
    }
  };

  return (
    <section
      aria-labelledby="campus-fin-heading"
      className="bg-white border border-[#E6E1D8] rounded-2xl shadow-xs p-6 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-4 border-b border-[#E6E1D8]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#641D32] text-[#C6A66B] flex items-center justify-center shrink-0">
            <Compass className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="campus-fin-heading"
              className="font-display text-lg font-semibold text-[#29262A]"
            >
              CAMPUS FIN · AI Financial Advisor
            </h2>
            <p className="text-xs text-[#6B646D]">
              Personalized hostel finance guidance &amp; live pacing from your {monthLabel} ledger
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {analysis?.hasBudget ? (
            <div className="inline-flex items-center gap-2 text-xs font-semibold">
              {analysis.budgetRatio >= 1 ? (
                <span className="text-rose-700 inline-flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" />
                  Over Monthly Budget
                </span>
              ) : analysis.budgetRatio >= 0.8 ? (
                <span className="text-[#876930] inline-flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" />
                  Approaching Budget Limit ({(analysis.budgetRatio * 100).toFixed(0)}%)
                </span>
              ) : (
                <span className="text-[#4B5B47] inline-flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  Budget Health: On Track
                </span>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenBudgetEditor}
              className="text-xs font-semibold text-[#641D32] hover:underline"
            >
              Set a monthly ₹ budget for personalized pacing
            </button>
          )}

          <button
            type="button"
            onClick={onOpenVoiceAssistant}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#FAF8F4] bg-[#641D32] hover:bg-[#401522] rounded-xl border border-[#C6A66B]/45 shadow-xs transition-colors whitespace-nowrap"
          >
            <Mic className="w-3.5 h-3.5 text-[#C6A66B]" aria-hidden="true" />
            <span>Voice Assistant</span>
          </button>
        </div>
      </div>

      {/* Bespoke Voice Assistant Spotlight Graphic Strip */}
      <div className="rounded-2xl bg-gradient-to-r from-[#FAF8F4] via-[#F6F0E6] to-[#FAF8F4] border border-[#E6E1D8] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-xl overflow-hidden border border-[#C6A66B]/60 bg-[#401522] shrink-0">
            {!emblemFailed ? (
              <img
                src="/src/assets/images/voice_assistant_emblem_1794981406468.jpg"
                alt="Campus Fin acoustic compass"
                referrerPolicy="no-referrer"
                onError={() => setEmblemFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[#C6A66B]">
                <Mic className="w-5 h-5" />
              </div>
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#29262A]">
              Hands-Free Voice Assistant
            </p>
            <p className="text-xs text-[#6B646D] mt-0.5">
              Speak to log expenses (“Log ₹180 for Food today”) or hear live budget insights aloud.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <svg
            width="64"
            height="28"
            viewBox="0 0 64 28"
            className="hidden md:block text-[#641D32]/55"
            aria-hidden="true"
          >
            {[6, 12, 20, 14, 24, 18, 10, 22, 16, 8].map((h, i) => (
              <rect
                key={i}
                x={i * 6 + 2}
                y={(28 - h) / 2}
                width="3"
                height={h}
                rx="1.5"
                fill="currentColor"
              />
            ))}
          </svg>
          <button
            type="button"
            onClick={onOpenVoiceAssistant}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#641D32] bg-white hover:bg-[#641D32] hover:text-[#FAF8F4] border border-[#C6A66B]/60 rounded-xl transition-colors whitespace-nowrap"
          >
            <Mic className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open Voice Studio</span>
          </button>
        </div>
      </div>

      {/* Live Metrics & Daily Simulator */}
      {analysis && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E6E1D8]">
              <p className="text-xs text-[#6B646D] mb-1">Primary Spending Driver</p>
              <p className="text-sm font-semibold text-[#29262A]">
                {analysis.topCategory.category} ·{' '}
                <span className="font-mono tabular-nums">
                  {formatINR(analysis.topCategory.total)}
                </span>
              </p>
              <p className="text-xs text-[#6B646D] mt-1">
                Accounts for {analysis.topCategory.sharePct.toFixed(0)}% of this month’s spend.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E6E1D8]">
              <p className="text-xs text-[#6B646D] mb-1">Weekday vs Weekend</p>
              <p className="text-sm font-semibold text-[#29262A] font-mono tabular-nums">
                {formatINR(analysis.weekdaySpend)} / {formatINR(analysis.weekendSpend)}
              </p>
              <p className="text-xs text-[#6B646D] mt-1">
                {analysis.weekendSpend > analysis.weekdaySpend * 0.6
                  ? 'Weekend outings are driving a higher share.'
                  : 'Weekday campus expenses remain steady.'}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E6E1D8]">
              <p className="text-xs text-[#6B646D] mb-1">Largest Single Entry</p>
              <p className="text-sm font-semibold text-[#29262A]">
                {analysis.largestExpense.category} ·{' '}
                <span className="font-mono tabular-nums">
                  {formatINR(analysis.largestExpense.amount)}
                </span>
              </p>
              <p className="text-xs text-[#6B646D] mt-1">
                Recorded on {analysis.largestExpense.date}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E6E1D8]">
              <p className="text-xs text-[#6B646D] mb-1">Daily Pace Advisory</p>
              <p className="text-sm font-semibold text-[#29262A] font-mono tabular-nums">
                {analysis.hasBudget
                  ? analysis.remaining > 0
                    ? `${formatINR(analysis.safeDaily)} / day safe`
                    : '₹0 / day remaining'
                  : `${formatINR(avgDailySpending)} / day avg`}
              </p>
              <p className="text-xs text-[#6B646D] mt-1">
                {analysis.hasBudget
                  ? `${remainingDays} ${remainingDays === 1 ? 'day' : 'days'} remaining in period`
                  : 'Current average daily spend'}
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 p-5 rounded-2xl bg-[#FAF8F4] border border-[#E6E1D8] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <label
                  htmlFor="daily-cap-slider"
                  className="text-xs font-semibold text-[#29262A]"
                >
                  Daily Allowance Simulator
                </label>
                <span className="font-mono text-sm font-bold text-[#641D32] tabular-nums">
                  {formatINR(simulatedDailyCap)}/day
                </span>
              </div>

              <input
                id="daily-cap-slider"
                type="range"
                min={50}
                max={2000}
                step={50}
                value={simulatedDailyCap}
                onChange={(e) => setSimulatedDailyCap(Number(e.target.value))}
                className="w-full accent-[#641D32] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-mono text-[#6B646D] mt-1">
                <span>₹50</span>
                <span>₹1,000</span>
                <span>₹2,000</span>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#E6E1D8] space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#6B646D]">
                  Projected month-end ({remainingDays}d left)
                </span>
                <span className="font-mono font-bold text-[#29262A] tabular-nums">
                  {formatINR(projectedMonthTotal)}
                </span>
              </div>
              {projectedDiff !== null && (
                <div className="flex items-center justify-between">
                  <span className="text-[#6B646D]">Projected budget balance</span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      projectedDiff >= 0 ? 'text-[#4B5B47]' : 'text-rose-700'
                    }`}
                  >
                    {projectedDiff >= 0
                      ? `+${formatINR(projectedDiff)} saved`
                      : `-${formatINR(Math.abs(projectedDiff))} over`}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Gemini AI Advisor Conversation */}
      <div className="rounded-2xl bg-[#FAF8F4] border border-[#E6E1D8] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#641D32]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#29262A]">
              Ask AI Financial Advisor
            </h3>
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setAiError('');
              }}
              className="text-xs font-medium text-[#6B646D] hover:text-[#641D32]"
            >
              Clear conversation
            </button>
          )}
        </div>

        {/* Quick Prompt Suggestions */}
        <div className="flex flex-wrap gap-2 mb-4">
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={aiLoading}
              onClick={() => void askAdvisor(prompt)}
              className="px-3 py-1.5 text-xs font-medium text-[#641D32] bg-white hover:bg-[#641D32]/8 border border-[#E6E1D8] hover:border-[#C6A66B] rounded-xl transition-colors disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Conversation Thread */}
        {(messages.length > 0 || aiLoading) && (
          <div className="space-y-3 mb-4 max-h-72 overflow-y-auto pr-1">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`p-3.5 rounded-xl text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#641D32] text-[#FAF8F4] ml-auto max-w-xl'
                    : 'bg-white border border-[#E6E1D8] text-[#29262A] max-w-2xl whitespace-pre-line'
                }`}
              >
                <p>{msg.text}</p>
                {msg.role === 'model' && (
                  <button
                    type="button"
                    onClick={() => void handleSpeakMessage(msg)}
                    className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#641D32] hover:underline"
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {speakingMsgId === msg.id ? 'Stop Speaking' : 'Listen Aloud'}
                    </span>
                  </button>
                )}
              </div>
            ))}

            {aiLoading && (
              <div className="p-3.5 rounded-xl bg-white border border-[#E6E1D8] max-w-md space-y-2">
                <div className="h-3.5 w-3/4 bg-[#F0EFED] rounded animate-pulse" />
                <div className="h-3.5 w-1/2 bg-[#FAF8F4] rounded animate-pulse" />
              </div>
            )}
          </div>
        )}

        {aiError && (
          <p role="alert" className="text-xs font-medium text-rose-700 mb-3">
            {aiError}
          </p>
        )}

        {/* Question Form */}
        <form onSubmit={handleSubmitQuestion} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            maxLength={800}
            placeholder="Ask CAMPUS FIN AI about your hostel budget, food spend, or savings plan..."
            aria-label="Ask AI Financial Advisor"
            className="flex-1 px-4 py-2.5 text-sm bg-white border border-[#E6E1D8] rounded-xl text-[#29262A] placeholder:text-[#A39B9F] focus:outline-none focus:ring-2 focus:ring-[#641D32]/15 focus:border-[#641D32]"
          />
          <button
            type="submit"
            disabled={aiLoading || !questionInput.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#FAF8F4] bg-[#641D32] hover:bg-[#401522] disabled:opacity-55 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{aiLoading ? 'Analyzing...' : 'Ask Advisor'}</span>
          </button>
        </form>
      </div>
    </section>
  );
}
