import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Download,
  FileText,
  Pencil,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  MAX_AMOUNT,
  MIN_AMOUNT,
  formatINR,
  formatINRExact,
  formatMonthLabel,
  getCurrentMonthISO,
  getDaysInMonth,
  shiftMonthISO,
} from '../types/expense';

interface MonthlyOverviewCardProps {
  selectedMonth: string;
  totalSpent: number;
  previousMonthSpent: number;
  transactionCount: number;
  activeDaysCount: number;
  avgDailySpending: number;
  monthlyBudget: number | null;
  budgetEditTrigger: number;
  onSaveBudget: (amount: number) => Promise<void>;
  onExportCSV: () => void;
  onDownloadReport: () => void;
}

export function MonthlyOverviewCard({
  selectedMonth,
  totalSpent,
  previousMonthSpent,
  transactionCount,
  activeDaysCount,
  avgDailySpending,
  monthlyBudget,
  budgetEditTrigger,
  onSaveBudget,
  onExportCSV,
  onDownloadReport,
}: MonthlyOverviewCardProps) {
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');
  const [budgetError, setBudgetError] = useState('');
  const [savingBudget, setSavingBudget] = useState(false);

  const currentMonthISO = getCurrentMonthISO();
  const isCurrentMonth = selectedMonth === currentMonthISO;
  const monthLabel = formatMonthLabel(selectedMonth);
  const prevMonthLabel = formatMonthLabel(shiftMonthISO(selectedMonth, -1)).split(' ')[0];

  const hasBudget = monthlyBudget !== null && monthlyBudget > 0;
  const remainingBudget = hasBudget ? monthlyBudget - totalSpent : null;
  const budgetPct = hasBudget ? (totalSpent / monthlyBudget) * 100 : 0;
  const clampedBarPct = Math.min(100, Math.max(0, budgetPct));
  const isWarning = hasBudget && budgetPct >= 80 && budgetPct < 100;
  const isExceeded = hasBudget && budgetPct >= 100;

  const hasPrevComparison = previousMonthSpent > 0 && totalSpent > 0;
  const momDeltaPct = hasPrevComparison
    ? ((totalSpent - previousMonthSpent) / previousMonthSpent) * 100
    : null;

  const daysInMonth = getDaysInMonth(selectedMonth);
  const todayDay = new Date().getDate();
  const remainingDays = isCurrentMonth
    ? Math.max(1, daysInMonth - todayDay + 1)
    : daysInMonth;
  const safeDailyAllowance =
    hasBudget && remainingBudget !== null && remainingBudget > 0
      ? remainingBudget / remainingDays
      : 0;

  useEffect(() => {
    if (budgetEditTrigger > 0) {
      setBudgetInput(hasBudget ? String(monthlyBudget) : '15000');
      setBudgetError('');
      setEditingBudget(true);
    }
  }, [budgetEditTrigger, hasBudget, monthlyBudget]);

  const openBudgetEditor = () => {
    setBudgetInput(hasBudget ? String(monthlyBudget) : '15000');
    setBudgetError('');
    setEditingBudget(true);
  };

  const handleBudgetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = Number(budgetInput);
    if (!Number.isFinite(parsed) || parsed < MIN_AMOUNT || parsed > MAX_AMOUNT) {
      setBudgetError(
        `Enter a valid budget between ₹1 and ₹${MAX_AMOUNT.toLocaleString('en-IN')}.`,
      );
      return;
    }
    setSavingBudget(true);
    setBudgetError('');
    try {
      await onSaveBudget(parsed);
      setEditingBudget(false);
    } catch (err) {
      setBudgetError(err instanceof Error ? err.message : 'Failed to save budget.');
    } finally {
      setSavingBudget(false);
    }
  };

  return (
    <motion.section
      id="overview"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="relative overflow-hidden bg-gradient-to-br from-[#641D32] via-[#531728] to-[#401522] text-[#FAF8F4] border border-[#C6A66B]/30 rounded-3xl shadow-md p-6 sm:p-8"
    >
      {/* Subtle Restrained Champagne-Gold Ambient Lighting & Architectural Compass Filigree */}
      <div
        className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#C6A66B]/12 blur-3xl"
        aria-hidden="true"
      />
      <svg
        className="pointer-events-none absolute -right-10 -top-10 w-64 h-64 text-[#C6A66B]/14"
        viewBox="0 0 240 240"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="120" cy="120" r="96" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" />
        <circle cx="120" cy="120" r="68" stroke="currentColor" strokeWidth="1" />
        <path d="M120 14V226M14 120H226" stroke="currentColor" strokeWidth="0.75" />
        <path d="M46 46L194 194M194 46L46 194" stroke="currentColor" strokeWidth="0.6" opacity="0.7" />
      </svg>

      {/* Top Row: Heading & Export Controls */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-[#C6A66B] mb-2">
            TOTAL SPENT THIS MONTH · {monthLabel.toUpperCase()}
          </p>
          <p className="font-mono text-4xl sm:text-5xl font-bold tracking-tight text-[#FAF8F4] tabular-nums">
            {formatINRExact(totalSpent)}
          </p>
          {momDeltaPct !== null ? (
            <p className="text-xs text-[#FAF8F4]/80 mt-2 inline-flex items-center gap-1.5">
              {momDeltaPct > 0 ? (
                <ArrowUpRight className="w-3.5 h-3.5 text-[#E5C88B]" aria-hidden="true" />
              ) : (
                <ArrowDownRight className="w-3.5 h-3.5 text-[#A6B3A1]" aria-hidden="true" />
              )}
              <span className="font-mono tabular-nums font-semibold">
                {Math.abs(momDeltaPct).toFixed(1)}%
              </span>
              <span>
                {momDeltaPct > 0 ? 'higher' : 'lower'} than {prevMonthLabel}
              </span>
            </p>
          ) : (
            <p className="text-xs text-[#FAF8F4]/70 mt-2">
              Live hostel &amp; campus expenditure in Indian Rupees
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportCSV}
            disabled={transactionCount === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#FAF8F4] bg-white/10 hover:bg-white/16 disabled:opacity-45 border border-white/15 rounded-xl transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#C6A66B]" aria-hidden="true" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={onDownloadReport}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#29262A] bg-[#C6A66B] hover:bg-[#D4B67E] rounded-xl transition-colors whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Statement</span>
          </button>
        </div>
      </div>

      {/* Four Key Financial Metrics */}
      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 mt-7">
        <div className="bg-white/7 border border-white/10 rounded-2xl p-4">
          <p className="text-xs text-[#FAF8F4]/70 mb-1">Total Monthly Spending</p>
          <p className="font-mono text-xl font-bold text-[#FAF8F4] tabular-nums">
            {formatINR(totalSpent)}
          </p>
          <p className="text-[11px] text-[#C6A66B] mt-1">{monthLabel}</p>
        </div>

        <div className="bg-white/7 border border-white/10 rounded-2xl p-4">
          <p className="text-xs text-[#FAF8F4]/70 mb-1">Number of Transactions</p>
          <p className="font-mono text-xl font-bold text-[#FAF8F4] tabular-nums">
            {transactionCount}
          </p>
          <p className="text-[11px] text-[#FAF8F4]/65 mt-1">
            Across {activeDaysCount} {activeDaysCount === 1 ? 'active day' : 'active days'}
          </p>
        </div>

        <div className="bg-white/7 border border-white/10 rounded-2xl p-4">
          <p className="text-xs text-[#FAF8F4]/70 mb-1">Average Daily Spending</p>
          <p className="font-mono text-xl font-bold text-[#FAF8F4] tabular-nums">
            {formatINR(avgDailySpending)}
          </p>
          <p className="text-[11px] text-[#FAF8F4]/65 mt-1">Per day pace</p>
        </div>

        <div className="bg-white/7 border border-white/10 rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2 mb-1">
            <p className="text-xs text-[#FAF8F4]/70">Remaining Budget</p>
            {!editingBudget && (
              <button
                type="button"
                onClick={openBudgetEditor}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C6A66B] hover:text-[#E5C88B] whitespace-nowrap"
              >
                <Pencil className="w-3 h-3" aria-hidden="true" />
                <span>{hasBudget ? 'Edit' : 'Set'}</span>
              </button>
            )}
          </div>

          {editingBudget ? (
            <form onSubmit={handleBudgetSubmit} className="space-y-1.5 mt-1">
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-[#29262A]">
                    ₹
                  </span>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    max={MAX_AMOUNT}
                    value={budgetInput}
                    onChange={(e) => setBudgetInput(e.target.value)}
                    placeholder="15000"
                    aria-label="Monthly budget in rupees"
                    className="w-full pl-6 pr-2 py-1 text-xs font-mono tabular-nums text-[#29262A] bg-[#FAF8F4] border border-[#C6A66B] rounded-lg focus:outline-none"
                    autoFocus
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingBudget}
                  aria-label="Save budget"
                  className="p-1.5 text-[#29262A] bg-[#C6A66B] hover:bg-[#D4B67E] disabled:opacity-60 rounded-lg transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingBudget(false)}
                  aria-label="Cancel editing budget"
                  className="p-1.5 text-[#FAF8F4] bg-white/15 hover:bg-white/25 rounded-lg transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {budgetError && (
                <p className="text-[11px] text-[#FDE68A]">{budgetError}</p>
              )}
            </form>
          ) : hasBudget && remainingBudget !== null ? (
            <>
              <p
                className={`font-mono text-xl font-bold tabular-nums ${
                  remainingBudget < 0 ? 'text-[#FCA5A5]' : 'text-[#A6B3A1]'
                }`}
              >
                {remainingBudget < 0
                  ? `-${formatINR(Math.abs(remainingBudget))}`
                  : formatINR(remainingBudget)}
              </p>
              <p className="text-[11px] text-[#FAF8F4]/65 mt-1">
                {isCurrentMonth && remainingBudget > 0
                  ? `Safe pace: ${formatINR(safeDailyAllowance)}/day`
                  : `Cap: ${formatINR(monthlyBudget)}`}
              </p>
            </>
          ) : (
            <>
              <p className="font-display text-lg font-semibold text-[#FAF8F4]/90">
                Not set
              </p>
              <button
                type="button"
                onClick={openBudgetEditor}
                className="text-[11px] font-medium text-[#C6A66B] hover:underline mt-1 inline-block"
              >
                Set monthly ₹ limit
              </button>
            </>
          )}
        </div>
      </div>

      {/* Animated Budget Progress Bar & Semicircular Pace Gauge Graphic */}
      {hasBudget && remainingBudget !== null && (
        <div className="relative z-10 mt-6 pt-5 border-t border-white/12 flex flex-col sm:flex-row sm:items-center gap-5">
          {/* Compact Semicircular Budget Arc Gauge Graphic */}
          <div className="flex items-center gap-3 shrink-0">
            <svg
              width="76"
              height="46"
              viewBox="0 0 76 46"
              className="overflow-visible shrink-0"
              aria-hidden="true"
            >
              <path
                d="M 8 40 A 30 30 0 0 1 68 40"
                fill="none"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <path
                d="M 8 40 A 30 30 0 0 1 68 40"
                fill="none"
                stroke={isExceeded ? '#F87171' : isWarning ? '#C6A66B' : '#A6B3A1'}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={`${(clampedBarPct / 100) * 94.25} 94.25`}
              />
              <text
                x="38"
                y="37"
                textAnchor="middle"
                fill="#FAF8F4"
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="700"
              >
                {Math.min(999, Math.round(budgetPct))}%
              </text>
            </svg>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
              <span className="font-medium text-[#FAF8F4]/85">
                Monthly Budget ({formatINR(monthlyBudget)}) ·{' '}
                <span className="font-mono tabular-nums text-[#C6A66B]">
                  {budgetPct.toFixed(1)}% used
                </span>
              </span>
              <span className="font-mono text-[#FAF8F4]/90 tabular-nums">
                {remainingBudget >= 0
                  ? `${formatINR(remainingBudget)} remaining`
                  : `${formatINR(Math.abs(remainingBudget))} over budget`}
              </span>
            </div>

            <div
              className="w-full h-2.5 bg-black/30 rounded-full overflow-hidden"
              role="progressbar"
              aria-valuenow={Math.round(clampedBarPct)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Monthly budget progress"
            >
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${clampedBarPct}%` }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className={`h-full rounded-full ${
                  isExceeded
                    ? 'bg-[#F87171]'
                    : isWarning
                    ? 'bg-[#C6A66B]'
                    : 'bg-[#A6B3A1]'
                }`}
              />
            </div>
          </div>
        </div>
      )}

      {hasBudget && remainingBudget !== null && (isWarning || isExceeded) && (
            <div
              role="alert"
              className="mt-3 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-black/25 border border-[#C6A66B]/40 text-xs font-medium text-[#FAF8F4]"
            >
              <AlertTriangle className="w-4 h-4 text-[#C6A66B] shrink-0" aria-hidden="true" />
              <span>
                {isExceeded
                  ? `You have exceeded your ${formatINR(monthlyBudget)} monthly budget by ${formatINR(totalSpent - monthlyBudget)}.`
                  : `Attention: You have used ${budgetPct.toFixed(0)}% of your ${formatINR(monthlyBudget)} monthly budget.`}
              </span>
            </div>
      )}
    </motion.section>
  );
}
