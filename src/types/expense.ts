export const EXPENSE_CATEGORIES = [
  'Food',
  'Hostel',
  'Books',
  'Entertainment',
  'Others',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface Expense {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  amount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UserBudget {
  userId: string;
  monthlyBudget: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error';
  message: string;
}

// Blueprint-synchronized validation constants
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const UID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const UID_MAX_LENGTH = 128;
export const MIN_AMOUNT = 0.01;
export const MAX_AMOUNT = 10000000;

export interface CategoryTheme {
  label: ExpenseCategory;
  color: string;
  barHoverColor: string;
  softBg: string;
  softText: string;
  borderTint: string;
}

export const CATEGORY_THEMES: Record<ExpenseCategory, CategoryTheme> = {
  Food: {
    label: 'Food',
    color: '#641D32',
    barHoverColor: '#401522',
    softBg: 'bg-[#641D32]/10',
    softText: 'text-[#641D32]',
    borderTint: 'border-[#641D32]/20',
  },
  Hostel: {
    label: 'Hostel',
    color: '#29262A',
    barHoverColor: '#181619',
    softBg: 'bg-[#29262A]/10',
    softText: 'text-[#29262A]',
    borderTint: 'border-[#29262A]/20',
  },
  Books: {
    label: 'Books',
    color: '#C6A66B',
    barHoverColor: '#A9884B',
    softBg: 'bg-[#C6A66B]/18',
    softText: 'text-[#876930]',
    borderTint: 'border-[#C6A66B]/35',
  },
  Entertainment: {
    label: 'Entertainment',
    color: '#7A5470',
    barHoverColor: '#5D3D54',
    softBg: 'bg-[#7A5470]/12',
    softText: 'text-[#6A4560]',
    borderTint: 'border-[#7A5470]/25',
  },
  Others: {
    label: 'Others',
    color: '#6E8269',
    barHoverColor: '#52634E',
    softBg: 'bg-[#A6B3A1]/22',
    softText: 'text-[#4B5B47]',
    borderTint: 'border-[#A6B3A1]/40',
  },
};

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const isWhole = Math.abs(safe - Math.round(safe)) < 0.005;
  return `₹${isWhole ? inrWholeFormatter.format(Math.round(safe)) : inrDecimalFormatter.format(safe)}`;
}

export function formatINRExact(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${inrDecimalFormatter.format(safe)}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function shiftMonthISO(monthISO: string, delta: number): string {
  const [yStr, mStr] = monthISO.split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  const target = new Date(year, monthIdx + delta, 1);
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthISO: string): string {
  const [yStr, mStr] = monthISO.split('-');
  const date = new Date(Number(yStr), Number(mStr) - 1, 1);
  return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export function formatShortMonthLabel(monthISO: string): string {
  const [yStr, mStr] = monthISO.split('-');
  const date = new Date(Number(yStr), Number(mStr) - 1, 1);
  return date.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
}

export function getDaysInMonth(monthISO: string): number {
  const [yStr, mStr] = monthISO.split('-');
  return new Date(Number(yStr), Number(mStr), 0).getDate();
}

export function getFirstWeekdayOfMonth(monthISO: string): number {
  // Returns 0 (Monday) .. 6 (Sunday) for clean Mon-Sun calendar grid
  const [yStr, mStr] = monthISO.split('-');
  const jsDay = new Date(Number(yStr), Number(mStr) - 1, 1).getDay();
  return (jsDay + 6) % 7;
}

export function formatDisplayDate(dateISO: string): string {
  const [yStr, mStr, dStr] = dateISO.split('-');
  const date = new Date(Number(yStr), Number(mStr) - 1, Number(dStr));
  return date.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getRelativeDateTag(dateISO: string): string | null {
  const today = getTodayISO();
  if (dateISO === today) return 'Today';
  const now = new Date();
  const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yestISO = `${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(2, '0')}-${String(yest.getDate()).padStart(2, '0')}`;
  if (dateISO === yestISO) return 'Yesterday';
  return null;
}

export function getGreetingText(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}
