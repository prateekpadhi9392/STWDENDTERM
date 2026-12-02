import { FormEvent, useEffect, useRef, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  DATE_PATTERN,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  MAX_AMOUNT,
  MIN_AMOUNT,
  getTodayISO,
} from '../types/expense';
import { CategoryIcon } from './CategoryIcon';

interface AddExpenseFormProps {
  prefillTrigger?: {
    category: ExpenseCategory;
    amount: number;
    nonce: number;
  } | null;
  onAddExpense: (input: {
    date: string;
    category: ExpenseCategory;
    amount: number;
  }) => Promise<void>;
}

export function AddExpenseForm({
  prefillTrigger,
  onAddExpense,
}: AddExpenseFormProps) {
  const [date, setDate] = useState<string>(getTodayISO());
  const [category, setCategory] = useState<ExpenseCategory>('Food');
  const [amountInput, setAmountInput] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [justAdded, setJustAdded] = useState<boolean>(false);
  const amountRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!prefillTrigger) return;
    setCategory(prefillTrigger.category);
    setAmountInput(String(prefillTrigger.amount));
    setError('');
    amountRef.current?.focus();
  }, [prefillTrigger]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!DATE_PATTERN.test(date)) {
      setError('Please pick a valid expense date.');
      return;
    }

    if (!EXPENSE_CATEGORIES.includes(category)) {
      setError('Please select a valid category.');
      return;
    }

    const parsedAmount = Number(amountInput);
    if (!amountInput.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Amount must be greater than ₹0.');
      return;
    }

    if (parsedAmount < MIN_AMOUNT || parsedAmount > MAX_AMOUNT) {
      setError(
        `Amount must be between ₹${MIN_AMOUNT} and ₹${MAX_AMOUNT.toLocaleString('en-IN')}.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      await onAddExpense({
        date,
        category,
        amount: parsedAmount,
      });
      setAmountInput('');
      setJustAdded(true);
      window.setTimeout(() => setJustAdded(false), 1600);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save expense.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="add-expense"
      className="bg-white border border-[#E6E1D8] rounded-2xl shadow-xs p-6"
    >
      <div className="mb-5">
        <h2 className="font-display text-lg font-semibold text-[#29262A]">
          Add Expense
        </h2>
        <p className="text-xs text-[#6B646D] mt-0.5">
          Log an expense with date, category, and amount in Indian Rupees (₹).
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end"
      >
        {/* Input 1: Date */}
        <div className="lg:col-span-3">
          <label
            htmlFor="expense-date"
            className="block text-xs font-semibold text-[#29262A] mb-1.5"
          >
            Date
          </label>
          <input
            id="expense-date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAF8F4] border border-[#E6E1D8] rounded-xl text-[#29262A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#641D32]/15 focus:border-[#641D32] transition-colors"
          />
        </div>

        {/* Input 2: Category */}
        <div className="lg:col-span-4">
          <label
            htmlFor="expense-category"
            className="block text-xs font-semibold text-[#29262A] mb-1.5"
          >
            Category
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#641D32]">
              <CategoryIcon category={category} className="w-4 h-4" />
            </span>
            <select
              id="expense-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="w-full pl-10 pr-4 py-2.5 text-sm font-medium bg-[#FAF8F4] border border-[#E6E1D8] rounded-xl text-[#29262A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#641D32]/15 focus:border-[#641D32] transition-colors cursor-pointer"
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Input 3: Amount (₹) */}
        <div className="lg:col-span-3">
          <label
            htmlFor="expense-amount"
            className="block text-xs font-semibold text-[#29262A] mb-1.5"
          >
            Amount (₹)
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-semibold text-[#6B646D]">
              ₹
            </span>
            <input
              ref={amountRef}
              id="expense-amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              max={MAX_AMOUNT}
              required
              placeholder="250.00"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAF8F4] border border-[#E6E1D8] rounded-xl text-[#29262A] placeholder:text-[#A39B9F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#641D32]/15 focus:border-[#641D32] transition-colors"
            />
          </div>
        </div>

        {/* Primary Submit Button */}
        <div className="sm:col-span-2 lg:col-span-2">
          <button
            type="submit"
            disabled={submitting}
            className={`w-full h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold tracking-wide text-[#FAF8F4] rounded-xl transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#641D32] ${
              justAdded
                ? 'bg-[#4B5B47] hover:bg-[#3B4938]'
                : 'bg-[#641D32] hover:bg-[#401522] border border-[#C6A66B]/35 shadow-sm shadow-[#641D32]/15'
            } disabled:opacity-60`}
          >
            <AnimatePresence mode="wait" initial={false}>
              {justAdded ? (
                <motion.span
                  key="added"
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  transition={{ duration: 0.16 }}
                  className="inline-flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>ADDED</span>
                </motion.span>
              ) : (
                <motion.span
                  key="default"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.14 }}
                  className="inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{submitting ? 'SAVING...' : 'ADD EXPENSE'}</span>
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>
      </form>

      {error && (
        <p role="alert" className="mt-3 text-xs font-medium text-rose-700">
          {error}
        </p>
      )}
    </section>
  );
}
