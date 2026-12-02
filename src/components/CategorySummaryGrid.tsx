import {
  CATEGORY_THEMES,
  EXPENSE_CATEGORIES,
  Expense,
  ExpenseCategory,
  formatINR,
} from '../types/expense';
import { CategoryIcon } from './CategoryIcon';

interface CategorySummaryGridProps {
  expenses: Expense[];
  totalSpent: number;
  activeCategoryFilter: ExpenseCategory | 'All';
  onSelectCategoryFilter: (cat: ExpenseCategory | 'All') => void;
}

export function CategorySummaryGrid({
  expenses,
  totalSpent,
  activeCategoryFilter,
  onSelectCategoryFilter,
}: CategorySummaryGridProps) {
  return (
    <section id="categories" aria-labelledby="category-summary-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3.5">
        <h2
          id="category-summary-heading"
          className="font-display text-base font-semibold text-[#29262A]"
        >
          Category-Wise Spending Summary
        </h2>
        <span className="text-xs text-[#6B646D]">
          Click any category to filter history
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {EXPENSE_CATEGORIES.map((cat) => {
          const catExpenses = expenses.filter((e) => e.category === cat);
          const catTotal = catExpenses.reduce((sum, e) => sum + e.amount, 0);
          const pct = totalSpent > 0 ? (catTotal / totalSpent) * 100 : 0;
          const theme = CATEGORY_THEMES[cat];
          const isSelected = activeCategoryFilter === cat;

          return (
            <button
              key={cat}
              type="button"
              onClick={() =>
                onSelectCategoryFilter(isSelected ? 'All' : cat)
              }
              className={`text-left bg-white rounded-2xl p-4 border transition-all duration-150 ${
                isSelected
                  ? 'border-[#641D32] ring-2 ring-[#641D32]/15 shadow-sm'
                  : 'border-[#E6E1D8] hover:border-[#C6A66B] shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <div
                  className={`w-9 h-9 rounded-xl ${theme.softBg} ${theme.softText} flex items-center justify-center shrink-0`}
                >
                  <CategoryIcon category={cat} className="w-4 h-4" />
                </div>
                <span className="font-mono text-xs font-semibold text-[#6B646D] tabular-nums">
                  {pct.toFixed(1)}%
                </span>
              </div>

              <div className="text-xs font-semibold text-[#29262A] truncate">
                {cat}
              </div>
              <div className="font-mono text-lg font-bold text-[#29262A] tabular-nums mt-0.5">
                {formatINR(catTotal)}
              </div>

              <div className="mt-2.5 w-full h-1.5 bg-[#F0EFED] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, pct)}%`,
                    backgroundColor: theme.color,
                  }}
                />
              </div>

              <p className="text-[11px] text-[#6B646D] mt-2">
                {catExpenses.length}{' '}
                {catExpenses.length === 1 ? 'transaction' : 'transactions'}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
