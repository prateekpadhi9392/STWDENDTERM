import { useMemo, useState } from 'react';
import { CalendarDays, TrendingUp } from 'lucide-react';
import {
  CATEGORY_THEMES,
  EXPENSE_CATEGORIES,
  Expense,
  ExpenseCategory,
  formatDisplayDate,
  formatINR,
  formatMonthLabel,
  formatShortMonthLabel,
  getDaysInMonth,
  getFirstWeekdayOfMonth,
  shiftMonthISO,
} from '../types/expense';

interface AnalyticsChartsProps {
  selectedMonth: string;
  monthExpenses: Expense[];
  allExpenses: Expense[];
  totalSpent: number;
  avgDailySpending: number;
  onSelectMonth: (monthISO: string) => void;
}

export function AnalyticsCharts({
  selectedMonth,
  monthExpenses,
  allExpenses,
  totalSpent,
  avgDailySpending,
  onSelectMonth,
}: AnalyticsChartsProps) {
  const [hoveredCategory, setHoveredCategory] = useState<ExpenseCategory | null>(null);
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const [selectedCalendarDay, setSelectedCalendarDay] = useState<number | null>(null);

  // A & C. Category Breakdown
  const categoryStats = useMemo(() => {
    return EXPENSE_CATEGORIES.map((cat) => {
      const items = monthExpenses.filter((e) => e.category === cat);
      const total = items.reduce((s, e) => s + e.amount, 0);
      const share = totalSpent > 0 ? (total / totalSpent) * 100 : 0;
      return {
        category: cat,
        total,
        count: items.length,
        share,
        theme: CATEGORY_THEMES[cat],
      };
    });
  }, [monthExpenses, totalSpent]);

  const maxCategoryValue = useMemo(() => {
    const rawMax = Math.max(...categoryStats.map((c) => c.total), 0);
    if (rawMax <= 0) return 1000;
    const step = rawMax <= 1000 ? 250 : rawMax <= 5000 ? 1000 : rawMax <= 20000 ? 5000 : 10000;
    return Math.ceil((rawMax * 1.15) / step) * step;
  }, [categoryStats]);

  // B & D. Daily Series
  const daysInMonth = useMemo(() => getDaysInMonth(selectedMonth), [selectedMonth]);
  const firstWeekday = useMemo(
    () => getFirstWeekdayOfMonth(selectedMonth),
    [selectedMonth],
  );

  const dailySeries = useMemo(() => {
    const map = new Map<number, number>();
    for (let d = 1; d <= daysInMonth; d++) map.set(d, 0);
    for (const e of monthExpenses) {
      const dayNum = Number(e.date.split('-')[2]);
      if (dayNum >= 1 && dayNum <= daysInMonth) {
        map.set(dayNum, (map.get(dayNum) ?? 0) + e.amount);
      }
    }
    return Array.from({ length: daysInMonth }, (_, i) => {
      const day = i + 1;
      return {
        day,
        dateISO: `${selectedMonth}-${String(day).padStart(2, '0')}`,
        total: map.get(day) ?? 0,
      };
    });
  }, [monthExpenses, daysInMonth, selectedMonth]);

  const maxDailyValue = useMemo(() => {
    const rawMax = Math.max(...dailySeries.map((d) => d.total), 0);
    return rawMax > 0 ? rawMax : 1000;
  }, [dailySeries]);

  const dailyExtremes = useMemo(() => {
    const active = dailySeries.filter((d) => d.total > 0);
    if (active.length === 0) {
      return { highest: null, lowest: null };
    }
    const sorted = [...active].sort((a, b) => b.total - a.total);
    return {
      highest: sorted[0],
      lowest: sorted[sorted.length - 1],
    };
  }, [dailySeries]);

  // Line Chart SVG Path Coordinates (viewBox 560 x 160)
  const lineChartCoords = useMemo(() => {
    const width = 560;
    const height = 140;
    const padX = 12;
    const padY = 14;
    const usableW = width - padX * 2;
    const usableH = height - padY * 2;

    const points = dailySeries.map((d, idx) => {
      const x =
        dailySeries.length > 1
          ? padX + (idx / (dailySeries.length - 1)) * usableW
          : width / 2;
      const y =
        padY + usableH - (Math.min(d.total, maxDailyValue) / maxDailyValue) * usableH;
      return { ...d, x, y };
    });

    const linePath = points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');

    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`
        : '';

    return { points, linePath, areaPath, width, height };
  }, [dailySeries, maxDailyValue]);

  // C. Doughnut Segments
  const doughnutSegments = useMemo(() => {
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    return categoryStats.map((item) => {
      const length = totalSpent > 0 ? (item.share / 100) * circumference : 0;
      const seg = {
        ...item,
        radius,
        circumference,
        strokeDasharray: `${length} ${circumference}`,
        strokeDashoffset: -offset,
      };
      offset += length;
      return seg;
    });
  }, [categoryStats, totalSpent]);

  // E. Monthly Comparison (Last 5 months ending at selectedMonth)
  const monthlyComparison = useMemo(() => {
    const months = [-4, -3, -2, -1, 0].map((delta) =>
      shiftMonthISO(selectedMonth, delta),
    );
    const items = months.map((m) => {
      const sum = allExpenses
        .filter((e) => e.date.startsWith(`${m}-`))
        .reduce((acc, e) => acc + e.amount, 0);
      return {
        monthISO: m,
        label: formatShortMonthLabel(m),
        fullLabel: formatMonthLabel(m),
        total: sum,
        isSelected: m === selectedMonth,
      };
    });
    const maxVal = Math.max(...items.map((i) => i.total), 1);
    return { items, maxVal };
  }, [allExpenses, selectedMonth]);

  const activeCategoryHover = hoveredCategory
    ? categoryStats.find((c) => c.category === hoveredCategory) ?? null
    : null;

  const activeDayHover = hoveredDay !== null
    ? dailySeries.find((d) => d.day === hoveredDay) ?? null
    : null;

  const inspectedCalendarDay = selectedCalendarDay !== null
    ? dailySeries.find((d) => d.day === selectedCalendarDay) ?? null
    : null;

  return (
    <section id="analytics" className="space-y-5">
      {/* Row 1: Interactive Bar Chart + Doughnut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* A. Interactive Bar Chart */}
        <div className="lg:col-span-7 bg-white border border-[#E6E1D8] rounded-2xl shadow-xs p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-[#29262A]">
                Where Does Your Money Go?
              </h2>
              <p className="text-xs text-[#6B646D] mt-0.5">
                Interactive category spending breakdown in ₹
              </p>
            </div>

            <div className="min-h-[28px] flex items-center">
              {activeCategoryHover ? (
                <div className="px-3 py-1 bg-[#29262A] text-[#FAF8F4] rounded-lg text-xs font-medium flex items-center gap-2 shadow-sm">
                  <span>{activeCategoryHover.category}</span>
                  <span className="text-[#8E868F]">·</span>
                  <span className="font-mono tabular-nums">
                    {formatINR(activeCategoryHover.total)}
                  </span>
                  <span className="text-[#8E868F]">·</span>
                  <span className="font-mono tabular-nums text-[#C6A66B]">
                    {activeCategoryHover.share.toFixed(1)}%
                  </span>
                </div>
              ) : (
                <span className="text-xs font-mono text-[#6B646D] tabular-nums">
                  Total: {formatINR(totalSpent)}
                </span>
              )}
            </div>
          </div>

          <div className="relative pt-4 pb-2">
            <div className="flex">
              <div className="w-16 sm:w-20 pr-3 flex flex-col justify-between text-right h-56 text-[11px] font-mono text-[#6B646D] tabular-nums select-none">
                <span>{formatINR(maxCategoryValue)}</span>
                <span>{formatINR(Math.round(maxCategoryValue * 0.75))}</span>
                <span>{formatINR(Math.round(maxCategoryValue * 0.5))}</span>
                <span>{formatINR(Math.round(maxCategoryValue * 0.25))}</span>
                <span>₹0</span>
              </div>

              <div className="flex-1 relative h-56 border-b border-[#E6E1D8]">
                {[0, 25, 50, 75].map((pct) => (
                  <div
                    key={pct}
                    className="absolute inset-x-0 border-t border-dashed border-[#E6E1D8] pointer-events-none"
                    style={{ top: `${pct}%` }}
                  />
                ))}

                <div className="relative z-10 h-full grid grid-cols-5 gap-2 sm:gap-4 items-end px-1 sm:px-3">
                  {categoryStats.map((item) => {
                    const heightPct =
                      item.total > 0
                        ? Math.max(4, (item.total / maxCategoryValue) * 100)
                        : 0;
                    const isHovered = hoveredCategory === item.category;

                    return (
                      <div
                        key={item.category}
                        onMouseEnter={() => setHoveredCategory(item.category)}
                        onMouseLeave={() => setHoveredCategory(null)}
                        onFocus={() => setHoveredCategory(item.category)}
                        onBlur={() => setHoveredCategory(null)}
                        tabIndex={0}
                        role="img"
                        aria-label={`${item.category}: ${formatINR(item.total)} (${item.share.toFixed(1)}%)`}
                        className="h-full flex flex-col items-center justify-end cursor-pointer focus:outline-none"
                      >
                        <span
                          className={`mb-1.5 text-[11px] font-mono font-semibold tabular-nums transition-colors truncate max-w-full ${
                            isHovered ? 'text-[#29262A]' : 'text-[#5C565E]'
                          }`}
                        >
                          {formatINR(item.total)}
                        </span>

                        <div className="w-full max-w-[44px] h-[82%] flex items-end justify-center">
                          <div
                            className="w-full rounded-t-xl transition-all duration-300 ease-out"
                            style={{
                              height: `${heightPct}%`,
                              minHeight: item.total > 0 ? '6px' : '2px',
                              backgroundColor:
                                item.total > 0
                                  ? isHovered
                                    ? item.theme.barHoverColor
                                    : item.theme.color
                                  : '#F0EFED',
                              transform: isHovered ? 'scaleY(1.03)' : 'scaleY(1)',
                              transformOrigin: 'bottom',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex mt-2.5">
              <div className="w-16 sm:w-20 pr-3" />
              <div className="flex-1 grid grid-cols-5 gap-2 sm:gap-4 px-1 sm:px-3 text-center">
                {categoryStats.map((item) => (
                  <span
                    key={item.category}
                    className={`text-xs font-medium truncate ${
                      hoveredCategory === item.category
                        ? 'text-[#641D32] font-semibold'
                        : 'text-[#5C565E]'
                    }`}
                  >
                    {item.category}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* C. Category Doughnut Chart */}
        <div className="lg:col-span-5 bg-white border border-[#E6E1D8] rounded-2xl shadow-xs p-6 flex flex-col justify-between">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-[#29262A]">
              Category Distribution
            </h2>
            <p className="text-xs text-[#6B646D] mt-0.5">
              Share of monthly expenditure across all 5 categories
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6 my-auto">
            <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
              <svg
                viewBox="0 0 140 140"
                className="w-full h-full -rotate-90"
                role="img"
                aria-label="Category doughnut chart"
              >
                <circle
                  cx="70"
                  cy="70"
                  r="56"
                  fill="none"
                  stroke="#F0EFED"
                  strokeWidth="16"
                />
                {totalSpent > 0 &&
                  doughnutSegments.map((seg) => (
                    <circle
                      key={seg.category}
                      cx="70"
                      cy="70"
                      r={seg.radius}
                      fill="none"
                      stroke={seg.theme.color}
                      strokeWidth={hoveredCategory === seg.category ? '19' : '16'}
                      strokeDasharray={seg.strokeDasharray}
                      strokeDashoffset={seg.strokeDashoffset}
                      className="transition-all duration-200 cursor-pointer"
                      onMouseEnter={() => setHoveredCategory(seg.category)}
                      onMouseLeave={() => setHoveredCategory(null)}
                    />
                  ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3 pointer-events-none">
                <span className="text-[10px] font-medium text-[#6B646D]">
                  {activeCategoryHover ? activeCategoryHover.category : 'Total'}
                </span>
                <span className="font-mono text-sm font-bold text-[#29262A] tabular-nums">
                  {activeCategoryHover
                    ? `${activeCategoryHover.share.toFixed(0)}%`
                    : formatINR(totalSpent)}
                </span>
              </div>
            </div>

            <ul className="flex-1 w-full space-y-2.5">
              {categoryStats.map((item) => (
                <li
                  key={item.category}
                  onMouseEnter={() => setHoveredCategory(item.category)}
                  onMouseLeave={() => setHoveredCategory(null)}
                  className="flex items-center justify-between gap-2 text-xs cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: item.theme.color }}
                      aria-hidden="true"
                    />
                    <span
                      className={`truncate ${
                        hoveredCategory === item.category
                          ? 'font-semibold text-[#641D32]'
                          : 'text-[#29262A]'
                      }`}
                    >
                      {item.category}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono tabular-nums shrink-0">
                    <span className="text-[#6B646D]">{item.share.toFixed(1)}%</span>
                    <span className="font-semibold text-[#29262A]">
                      {formatINR(item.total)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Row 2: Daily Spending Line Chart + Spending Calendar + Monthly Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* B. Daily Spending Line Chart */}
        <div className="lg:col-span-5 bg-white border border-[#E6E1D8] rounded-2xl shadow-xs p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[#29262A] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#641D32]" aria-hidden="true" />
                  <span>Daily Spending Line</span>
                </h2>
                <p className="text-xs text-[#6B646D] mt-0.5">
                  Daily trajectory for {formatMonthLabel(selectedMonth)}
                </p>
              </div>
              {activeDayHover && (
                <span className="px-2.5 py-1 bg-[#29262A] text-[#FAF8F4] rounded-lg text-xs font-mono tabular-nums">
                  Day {activeDayHover.day}: {formatINR(activeDayHover.total)}
                </span>
              )}
            </div>

            <div className="mt-2">
              <svg
                viewBox={`0 0 ${lineChartCoords.width} ${lineChartCoords.height}`}
                className="w-full h-36 overflow-visible"
                role="img"
                aria-label="Daily spending line chart"
              >
                <defs>
                  <linearGradient id="dailyAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#641D32" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#641D32" stopOpacity="0.01" />
                  </linearGradient>
                </defs>
                <line
                  x1="12"
                  y1="126"
                  x2="548"
                  y2="126"
                  stroke="#E6E1D8"
                  strokeWidth="1"
                />
                {lineChartCoords.areaPath && (
                  <path d={lineChartCoords.areaPath} fill="url(#dailyAreaGrad)" />
                )}
                {lineChartCoords.linePath && (
                  <path
                    d={lineChartCoords.linePath}
                    fill="none"
                    stroke="#641D32"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {lineChartCoords.points.map((pt) => {
                  const isActive = hoveredDay === pt.day;
                  return (
                    <g
                      key={pt.day}
                      onMouseEnter={() => setHoveredDay(pt.day)}
                      onMouseLeave={() => setHoveredDay(null)}
                      className="cursor-pointer"
                    >
                      <circle cx={pt.x} cy={pt.y} r="9" fill="transparent" />
                      {(pt.total > 0 || isActive) && (
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isActive ? '4.5' : '2.8'}
                          fill={isActive ? '#C6A66B' : '#641D32'}
                          stroke="#FFFFFF"
                          strokeWidth="1.5"
                        />
                      )}
                    </g>
                  );
                })}
              </svg>
              <div className="flex justify-between text-[11px] font-mono text-[#6B646D]">
                <span>Day 1</span>
                <span>Day {Math.ceil(daysInMonth / 2)}</span>
                <span>Day {daysInMonth}</span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-[#E6E1D8] grid grid-cols-3 gap-2 text-xs">
            <div>
              <p className="text-[11px] text-[#6B646D]">Highest Day</p>
              <p className="font-mono font-semibold text-[#29262A] tabular-nums mt-0.5">
                {dailyExtremes.highest ? formatINR(dailyExtremes.highest.total) : '₹0'}
              </p>
              {dailyExtremes.highest && (
                <p className="text-[10px] text-[#6B646D]">
                  Day {dailyExtremes.highest.day}
                </p>
              )}
            </div>
            <div>
              <p className="text-[11px] text-[#6B646D]">Lowest Active</p>
              <p className="font-mono font-semibold text-[#29262A] tabular-nums mt-0.5">
                {dailyExtremes.lowest ? formatINR(dailyExtremes.lowest.total) : '₹0'}
              </p>
              {dailyExtremes.lowest && (
                <p className="text-[10px] text-[#6B646D]">
                  Day {dailyExtremes.lowest.day}
                </p>
              )}
            </div>
            <div>
              <p className="text-[11px] text-[#6B646D]">Daily Average</p>
              <p className="font-mono font-semibold text-[#641D32] tabular-nums mt-0.5">
                {formatINR(avgDailySpending)}
              </p>
              <p className="text-[10px] text-[#6B646D]">Pace/day</p>
            </div>
          </div>
        </div>

        {/* D. Spending Calendar */}
        <div className="lg:col-span-4 bg-white border border-[#E6E1D8] rounded-2xl shadow-xs p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[#29262A] flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-[#641D32]" aria-hidden="true" />
                  <span>Spending Calendar</span>
                </h2>
                <p className="text-xs text-[#6B646D] mt-0.5">
                  Daily intensity heatmap
                </p>
              </div>
              {inspectedCalendarDay && (
                <span className="text-xs font-mono font-semibold text-[#641D32] tabular-nums">
                  {formatINR(inspectedCalendarDay.total)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-[#6B646D] mb-1.5">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, idx) => (
                <span key={idx}>{d}</span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: firstWeekday }).map((_, idx) => (
                <div key={`empty-${idx}`} className="h-8" />
              ))}
              {dailySeries.map((d) => {
                const ratio = d.total > 0 ? d.total / maxDailyValue : 0;
                const isSelected = selectedCalendarDay === d.day;
                let cellBg = 'bg-[#FAF8F4] text-[#6B646D]';
                if (d.total > 0) {
                  if (ratio > 0.7) cellBg = 'bg-[#641D32] text-[#FAF8F4] font-semibold';
                  else if (ratio > 0.35) cellBg = 'bg-[#641D32]/55 text-[#FAF8F4] font-semibold';
                  else cellBg = 'bg-[#641D32]/18 text-[#401522] font-semibold';
                }

                return (
                  <button
                    key={d.day}
                    type="button"
                    onClick={() =>
                      setSelectedCalendarDay(isSelected ? null : d.day)
                    }
                    title={`${formatDisplayDate(d.dateISO)}: ${formatINR(d.total)}`}
                    className={`h-8 rounded-lg text-[11px] font-mono tabular-nums transition-all ${cellBg} ${
                      isSelected ? 'ring-2 ring-[#C6A66B]' : 'hover:ring-1 hover:ring-[#C6A66B]'
                    }`}
                  >
                    {d.day}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-[11px] text-[#6B646D] mt-4 pt-3 border-t border-[#E6E1D8]">
            {inspectedCalendarDay
              ? `${formatDisplayDate(inspectedCalendarDay.dateISO)}: ${formatINR(inspectedCalendarDay.total)} spent`
              : 'Click any date cell to inspect that day’s total spend.'}
          </p>
        </div>

        {/* E. Monthly Comparison */}
        <div className="lg:col-span-3 bg-white border border-[#E6E1D8] rounded-2xl shadow-xs p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#29262A]">
              Monthly Comparison
            </h2>
            <p className="text-xs text-[#6B646D] mt-0.5 mb-5">
              5-month historical spend
            </p>

            <div className="space-y-3.5">
              {monthlyComparison.items.map((m) => {
                const pct = m.total > 0 ? Math.max(6, (m.total / monthlyComparison.maxVal) * 100) : 0;
                return (
                  <button
                    key={m.monthISO}
                    type="button"
                    onClick={() => onSelectMonth(m.monthISO)}
                    className="w-full text-left group"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span
                        className={`font-medium ${
                          m.isSelected
                            ? 'text-[#641D32] font-semibold'
                            : 'text-[#5C565E] group-hover:text-[#29262A]'
                        }`}
                      >
                        {m.label}
                      </span>
                      <span className="font-mono font-semibold text-[#29262A] tabular-nums">
                        {formatINR(m.total)}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#F0EFED] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          m.isSelected ? 'bg-[#641D32]' : 'bg-[#C6A66B]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-[11px] text-[#6B646D] mt-4 pt-3 border-t border-[#E6E1D8]">
            Click any month bar to switch dashboard view.
          </p>
        </div>
      </div>
    </section>
  );
}
