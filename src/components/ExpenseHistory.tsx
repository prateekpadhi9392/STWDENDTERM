import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronRight,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATEGORY_THEMES,
  DATE_PATTERN,
  EXPENSE_CATEGORIES,
  Expense,
  ExpenseCategory,
  MAX_AMOUNT,
  MIN_AMOUNT,
  formatDisplayDate,
  formatINR,
  getRelativeDateTag,
} from '../types/expense';
import { CategoryIcon } from './CategoryIcon';

type SortMode = 'date-desc' | 'amount-desc' | 'amount-asc';

interface ExpenseHistoryProps {
  expenses: Expense[];
  monthLabel: string;
  loading: boolean;
  categoryFilter: ExpenseCategory | 'All';
  onCategoryFilterChange: (cat: ExpenseCategory | 'All') => void;
  onEditExpense: (input: {
    expenseId: string;
    date: string;
    category: ExpenseCategory;
    amount: number;
  }) => Promise<void>;
  onRequestDelete: (expense: Expense) => void;
}

export function ExpenseHistory({
  expenses,
  monthLabel,
  loading,
  categoryFilter,
  onCategoryFilterChange,
  onEditExpense,
  onRequestDelete,
}: ExpenseHistoryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('date-desc');
  const [collapsedDates, setCollapsedDates] = useState<Record<string, boolean>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editCategory, setEditCategory] = useState<ExpenseCategory>('Food');
  const [editAmount, setEditAmount] = useState('');
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [imgFailed, setImgFailed] = useState(false);

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = expenses.filter((e) => {
      if (categoryFilter !== 'All' && e.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const formattedDate = formatDisplayDate(e.date).toLowerCase();
      const formattedAmount = formatINR(e.amount).toLowerCase();
      return (
        e.category.toLowerCase().includes(q) ||
        e.date.includes(q) ||
        formattedDate.includes(q) ||
        String(e.amount).includes(q) ||
        formattedAmount.includes(q)
      );
    });

    if (sortMode === 'amount-desc') {
      return [...list].sort((a, b) => b.amount - a.amount);
    }
    if (sortMode === 'amount-asc') {
      return [...list].sort((a, b) => a.amount - b.amount);
    }
    return list;
  }, [expenses, categoryFilter, searchQuery, sortMode]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, Expense[]>();
    for (const exp of filteredExpenses) {
      const existing = map.get(exp.date);
      if (existing) {
        existing.push(exp);
      } else {
        map.set(exp.date, [exp]);
      }
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, items]) => ({
        date,
        items,
        subtotal: items.reduce((s, i) => s + i.amount, 0),
      }));
  }, [filteredExpenses]);

  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((s, e) => s + e.amount, 0),
    [filteredExpenses],
  );

  const toggleDateCollapse = (date: string) => {
    setCollapsedDates((prev) => ({
      ...prev,
      [date]: !prev[date],
    }));
  };

  const anyCollapsed = groupedByDate.some((g) => collapsedDates[g.date]);

  const toggleAllDates = () => {
    if (anyCollapsed) {
      setCollapsedDates({});
    } else {
      const next: Record<string, boolean> = {};
      for (const g of groupedByDate) next[g.date] = true;
      setCollapsedDates(next);
    }
  };

  const startEditing = (exp: Expense) => {
    setEditingId(exp.id);
    setEditDate(exp.date);
    setEditCategory(exp.category);
    setEditAmount(String(exp.amount));
    setEditError('');
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditError('');
  };

  const handleSaveEdit = async (expenseId: string) => {
    if (!DATE_PATTERN.test(editDate)) {
      setEditError('Enter a valid date.');
      return;
    }
    const parsed = Number(editAmount);
    if (!Number.isFinite(parsed) || parsed < MIN_AMOUNT || parsed > MAX_AMOUNT) {
      setEditError(`Enter an amount between ₹1 and ₹${MAX_AMOUNT.toLocaleString('en-IN')}.`);
      return;
    }
    setSavingEdit(true);
    setEditError('');
    try {
      await onEditExpense({
        expenseId,
        date: editDate,
        category: editCategory,
        amount: parsed,
      });
      setEditingId(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update expense.');
    } finally {
      setSavingEdit(false);
    }
  };

  const renderExpenseRow = (exp: Expense) => {
    const theme = CATEGORY_THEMES[exp.category];
    const isEditing = editingId === exp.id;

    if (isEditing) {
      return (
        <li key={exp.id} className="py-3 bg-[#FAF8F4] px-3 rounded-xl my-1">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
            <input
              type="date"
              value={editDate}
              onChange={(e) => setEditDate(e.target.value)}
              aria-label="Edit expense date"
              className="sm:col-span-4 px-3 py-1.5 text-xs font-mono bg-white border border-[#E6E1D8] rounded-lg focus:outline-none focus:border-[#641D32]"
            />
            <select
              value={editCategory}
              onChange={(e) => setEditCategory(e.target.value as ExpenseCategory)}
              aria-label="Edit expense category"
              className="sm:col-span-3 px-3 py-1.5 text-xs font-medium bg-white border border-[#E6E1D8] rounded-lg focus:outline-none focus:border-[#641D32]"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <div className="sm:col-span-3 relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-[#6B646D]">
                ₹
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={MAX_AMOUNT}
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
                aria-label="Edit expense amount"
                className="w-full pl-6 pr-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-[#E6E1D8] rounded-lg focus:outline-none focus:border-[#641D32]"
              />
            </div>
            <div className="sm:col-span-2 flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => handleSaveEdit(exp.id)}
                disabled={savingEdit}
                aria-label="Save changes"
                className="p-2 text-white bg-[#641D32] hover:bg-[#401522] disabled:opacity-60 rounded-lg transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={cancelEditing}
                disabled={savingEdit}
                aria-label="Cancel editing"
                className="p-2 text-[#5C565E] bg-white border border-[#E6E1D8] hover:bg-[#FAF8F4] rounded-lg transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {editError && (
            <p className="text-xs text-rose-700 mt-1.5">{editError}</p>
          )}
        </li>
      );
    }

    return (
      <li
        key={exp.id}
        className="py-3 px-2 -mx-2 flex items-center justify-between gap-3 hover:bg-[#FAF8F4]/90 rounded-xl transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl ${theme.softBg} ${theme.softText} flex items-center justify-center shrink-0`}
          >
            <CategoryIcon category={exp.category} className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#29262A] truncate">
              {exp.category}
            </p>
            <p className="text-xs text-[#6B646D]">
              {formatDisplayDate(exp.date)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <span className="font-mono text-sm sm:text-base font-semibold text-[#29262A] tabular-nums">
            {formatINR(exp.amount)}
          </span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => startEditing(exp)}
              aria-label={`Edit ${exp.category} expense of ${formatINR(exp.amount)}`}
              className="p-2 text-[#6B646D] hover:text-[#641D32] hover:bg-[#641D32]/8 rounded-lg transition-colors"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onRequestDelete(exp)}
              aria-label={`Delete ${exp.category} expense of ${formatINR(exp.amount)}`}
              className="p-2 text-[#6B646D] hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </li>
    );
  };

  return (
    <section
      id="history"
      className="bg-white border border-[#E6E1D8] rounded-2xl shadow-xs p-6"
    >
      {/* Header + Sort + Search */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#29262A]">
            Expense History
          </h2>
          <p className="text-xs text-[#6B646D] mt-0.5">
            {filteredExpenses.length}{' '}
            {filteredExpenses.length === 1 ? 'transaction' : 'transactions'} in{' '}
            {monthLabel}
            {filteredExpenses.length > 0 && (
              <>
                {' '}
                · Total{' '}
                <span className="font-mono font-semibold text-[#29262A] tabular-nums">
                  {formatINR(filteredTotal)}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {sortMode === 'date-desc' && groupedByDate.length > 1 && (
            <button
              type="button"
              onClick={toggleAllDates}
              className="px-3 py-2 text-xs font-medium text-[#5C565E] bg-[#FAF8F4] hover:bg-[#F0EFED] border border-[#E6E1D8] rounded-xl transition-colors whitespace-nowrap"
            >
              {anyCollapsed ? 'Expand All' : 'Collapse All'}
            </button>
          )}

          <div className="relative">
            <ArrowUpDown
              className="w-3.5 h-3.5 text-[#6B646D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Sort expenses"
              className="pl-8 pr-3 py-2 text-xs font-medium bg-[#FAF8F4] border border-[#E6E1D8] rounded-xl text-[#29262A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#641D32]/15 focus:border-[#641D32] cursor-pointer"
            >
              <option value="date-desc">Grouped by Date</option>
              <option value="amount-desc">Highest Amount (₹)</option>
              <option value="amount-asc">Lowest Amount (₹)</option>
            </select>
          </div>

          <div className="relative w-full sm:w-56">
            <Search
              className="w-4 h-4 text-[#6B646D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search category, date, or ₹..."
              aria-label="Search expenses"
              className="w-full pl-9 pr-3.5 py-2 text-sm bg-[#FAF8F4] border border-[#E6E1D8] rounded-xl text-[#29262A] placeholder:text-[#A39B9F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#641D32]/15 focus:border-[#641D32] transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-3 mb-5 border-b border-[#E6E1D8]">
        {(['All', ...EXPENSE_CATEGORIES] as const).map((cat) => {
          const isActive = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onCategoryFilterChange(cat)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#641D32] text-[#FAF8F4] shadow-xs'
                  : 'bg-[#FAF8F4] text-[#5C565E] hover:bg-[#F0EFED] hover:text-[#29262A]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="space-y-3" aria-label="Loading expenses">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-14 rounded-xl bg-[#F0EFED] animate-pulse"
            />
          ))}
        </div>
      ) : filteredExpenses.length === 0 ? (
        <div className="py-10 px-4 flex flex-col items-center text-center">
          {!imgFailed ? (
            <img
              src="/src/assets/images/ivory_ledger_empty_1794979485793.jpg"
              alt="Ivory student ledger notebook and champagne gold rupee coin"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-60 h-44 object-cover rounded-2xl border border-[#E6E1D8] shadow-xs mb-5"
            />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-[#FAF8F4] border border-[#E6E1D8] flex items-center justify-center text-[#641D32] mb-4 font-mono text-2xl font-bold">
              ₹
            </div>
          )}

          <h3 className="font-display text-base font-semibold text-[#29262A]">
            {expenses.length === 0
              ? `No expenses recorded for ${monthLabel}`
              : 'No matching expenses found'}
          </h3>
          <p className="text-sm text-[#6B646D] max-w-md mt-1 mb-4">
            {expenses.length === 0
              ? 'Use the Add Expense form above to log your mess meals, hostel dues, books, entertainment, or campus spending.'
              : 'Try clearing your search query or switching back to All categories.'}
          </p>
          {expenses.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                onCategoryFilterChange('All');
              }}
              className="px-4 py-2 text-xs font-semibold text-[#641D32] bg-[#641D32]/10 hover:bg-[#641D32]/15 rounded-xl transition-colors"
            >
              Reset Filters
            </button>
          ) : (
            <a
              href="#add-expense"
              className="px-4 py-2 text-xs font-semibold text-[#FAF8F4] bg-[#641D32] hover:bg-[#401522] rounded-xl transition-colors"
            >
              Log First Expense
            </a>
          )}
        </div>
      ) : sortMode === 'date-desc' ? (
        /* Expandable / Collapsible Date Groups */
        <div className="space-y-5">
          {groupedByDate.map((group) => {
            const relTag = getRelativeDateTag(group.date);
            const isCollapsed = Boolean(collapsedDates[group.date]);
            return (
              <div key={group.date}>
                <button
                  type="button"
                  onClick={() => toggleDateCollapse(group.date)}
                  aria-expanded={!isCollapsed}
                  className="w-full flex items-center justify-between gap-3 pb-2 border-b border-[#E6E1D8] text-left group"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#5C565E] group-hover:text-[#641D32] transition-colors">
                    {isCollapsed ? (
                      <ChevronRight className="w-3.5 h-3.5 text-[#6B646D]" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-[#6B646D]" />
                    )}
                    {relTag && (
                      <>
                        <span className="text-[#641D32]">{relTag}</span>
                        <span aria-hidden="true" className="text-[#C6A66B]">
                          ·
                        </span>
                      </>
                    )}
                    <span>{formatDisplayDate(group.date)}</span>
                    <span className="text-[#6B646D] font-normal">
                      ({group.items.length})
                    </span>
                  </div>
                  <div className="text-xs font-mono font-semibold text-[#29262A] tabular-nums">
                    Daily total {formatINR(group.subtotal)}
                  </div>
                </button>

                {!isCollapsed && (
                  <ul className="divide-y divide-[#F0EFED] pt-1">
                    {group.items.map(renderExpenseRow)}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <ul className="divide-y divide-[#F0EFED]">
          {filteredExpenses.map(renderExpenseRow)}
        </ul>
      )}
    </section>
  );
}
