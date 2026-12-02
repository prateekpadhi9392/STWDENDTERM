import { useCallback, useEffect, useMemo, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { ArrowUpRight, Bell, ChevronLeft, ChevronRight, Instagram, Mic } from 'lucide-react';
import { AccountSettingsModal } from './components/AccountSettingsModal';
import { AddExpenseForm } from './components/AddExpenseForm';
import { AnalyticsCharts } from './components/AnalyticsCharts';
import { CampusFinPanel } from './components/CampusFinPanel';
import { CampusGalleryStrip } from './components/CampusGalleryStrip';
import { CategorySummaryGrid } from './components/CategorySummaryGrid';
import { ConfirmModal } from './components/ConfirmModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpenseHistory } from './components/ExpenseHistory';
import { LoginScreen } from './components/LoginScreen';
import { MonthlyOverviewCard } from './components/MonthlyOverviewCard';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { VoiceAssistantModal } from './components/VoiceAssistantModal';
import { downloadMonthlyCSV, downloadMonthlyReport } from './lib/exportUtils';
import {
  OFFICIAL_INSTAGRAM,
  getInstagramProfileUrl,
  loadSavedInstagramHandle,
  saveInstagramHandle,
} from './lib/social';
import {
  auth,
  createExpense,
  deleteExpense,
  saveUserBudget,
  signInWithGoogle,
  signOutUser,
  subscribeToUserBudget,
  subscribeToUserExpenses,
  updateExpense,
} from './lib/firebase';
import {
  Expense,
  ExpenseCategory,
  ToastItem,
  UserBudget,
  formatINR,
  formatMonthLabel,
  getCurrentMonthISO,
  getDaysInMonth,
  getGreetingText,
  shiftMonthISO,
} from './types/expense';

function DashboardApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [allExpenses, setAllExpenses] = useState<Expense[]>([]);
  const [expensesLoading, setExpensesLoading] = useState(true);
  const [firestoreError, setFirestoreError] = useState<Error | null>(null);

  const [userBudget, setUserBudget] = useState<UserBudget | null>(null);

  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthISO());
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | 'All'>('All');
  const [activeNav, setActiveNav] = useState<string>('overview');
  const [budgetEditTrigger, setBudgetEditTrigger] = useState<number>(0);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [notificationsOpen, setNotificationsOpen] = useState<boolean>(false);
  const [voiceOpen, setVoiceOpen] = useState<boolean>(false);
  const [instagramHandle, setInstagramHandle] = useState<string>('');

  const [prefillTrigger, setPrefillTrigger] = useState<{
    category: ExpenseCategory;
    amount: number;
    nonce: number;
  } | null>(null);

  const [pendingDelete, setPendingDelete] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((type: 'success' | 'error', message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  if (firestoreError) {
    throw firestoreError;
  }

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setAllExpenses([]);
        setUserBudget(null);
        setInstagramHandle('');
        setExpensesLoading(false);
      } else {
        setInstagramHandle(loadSavedInstagramHandle(nextUser.uid));
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    setExpensesLoading(true);
    const unsubExpenses = subscribeToUserExpenses(
      user.uid,
      (items) => {
        setAllExpenses(items);
        setExpensesLoading(false);
      },
      (err) => {
        setExpensesLoading(false);
        setFirestoreError(err);
      },
    );

    const unsubBudget = subscribeToUserBudget(
      user.uid,
      (budget) => {
        setUserBudget(budget);
      },
      (err) => {
        setFirestoreError(err);
      },
    );

    return () => {
      unsubExpenses();
      unsubBudget();
    };
  }, [authReady, user]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message.replace('Firebase: ', '')
          : 'Google sign-in failed. Please try again.';
      setAuthError(msg);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      pushToast('success', 'Signed out successfully.');
    } catch {
      pushToast('error', 'Failed to sign out. Please try again.');
    }
  };

  const monthExpenses = useMemo(() => {
    return allExpenses.filter((e) => e.date.startsWith(`${selectedMonth}-`));
  }, [allExpenses, selectedMonth]);

  const previousMonthSpent = useMemo(() => {
    const prevMonthISO = shiftMonthISO(selectedMonth, -1);
    return allExpenses
      .filter((e) => e.date.startsWith(`${prevMonthISO}-`))
      .reduce((sum, e) => sum + e.amount, 0);
  }, [allExpenses, selectedMonth]);

  const totalSpent = useMemo(
    () => monthExpenses.reduce((sum, e) => sum + e.amount, 0),
    [monthExpenses],
  );

  const activeDaysCount = useMemo(() => {
    return new Set(monthExpenses.map((e) => e.date)).size;
  }, [monthExpenses]);

  const avgDailySpending = useMemo(() => {
    if (totalSpent <= 0) return 0;
    const currentMonth = getCurrentMonthISO();
    const daysInMonth = getDaysInMonth(selectedMonth);
    if (selectedMonth === currentMonth) {
      const todayDay = Math.max(1, new Date().getDate());
      return totalSpent / todayDay;
    }
    if (selectedMonth < currentMonth) {
      return totalSpent / daysInMonth;
    }
    return totalSpent / Math.max(1, activeDaysCount);
  }, [totalSpent, selectedMonth, activeDaysCount]);

  // Real budget notifications
  const notifications = useMemo(() => {
    const list: { id: string; title: string; detail: string; alert: boolean }[] = [];
    const budget = userBudget?.monthlyBudget ?? 0;
    if (budget > 0) {
      const pct = (totalSpent / budget) * 100;
      if (pct >= 100) {
        list.push({
          id: 'over-budget',
          title: 'Monthly Budget Exceeded',
          detail: `You have spent ${formatINR(totalSpent)} against your ${formatINR(budget)} cap.`,
          alert: true,
        });
      } else if (pct >= 80) {
        list.push({
          id: 'near-budget',
          title: '80% Budget Threshold Reached',
          detail: `${pct.toFixed(0)}% of your ${formatINR(budget)} monthly cap is used.`,
          alert: true,
        });
      } else {
        list.push({
          id: 'on-track',
          title: 'Budget On Track',
          detail: `${formatINR(budget - totalSpent)} remaining out of ${formatINR(budget)}.`,
          alert: false,
        });
      }
    } else {
      list.push({
        id: 'no-budget',
        title: 'Set Your Monthly Budget',
        detail: 'Add a monthly ₹ cap to receive automatic 80% pacing alerts.',
        alert: false,
      });
    }
    return list;
  }, [userBudget, totalSpent]);

  const hasAlertNotification = notifications.some((n) => n.alert);

  const handleNavigate = (sectionId: string) => {
    setActiveNav(sectionId);
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleOpenBudget = () => {
    setActiveNav('budget');
    setBudgetEditTrigger((n) => n + 1);
    document.getElementById('overview')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleAddExpense = async (input: {
    date: string;
    category: ExpenseCategory;
    amount: number;
  }) => {
    if (!user) return;
    try {
      await createExpense({
        userId: user.uid,
        date: input.date,
        category: input.category,
        amount: input.amount,
      });
      const entryMonth = input.date.slice(0, 7);
      if (entryMonth !== selectedMonth) {
        setSelectedMonth(entryMonth);
      }
      pushToast(
        'success',
        `Added ${input.category} (${formatINR(input.amount)}).`,
      );
    } catch (err) {
      pushToast('error', 'Could not save expense.');
      throw err;
    }
  };

  const handleEditExpense = async (input: {
    expenseId: string;
    date: string;
    category: ExpenseCategory;
    amount: number;
  }) => {
    if (!user) return;
    try {
      await updateExpense({
        expenseId: input.expenseId,
        userId: user.uid,
        date: input.date,
        category: input.category,
        amount: input.amount,
      });
      pushToast('success', 'Expense updated.');
    } catch (err) {
      pushToast('error', 'Failed to update expense.');
      throw err;
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteExpense(pendingDelete.id);
      pushToast(
        'success',
        `Deleted ${pendingDelete.category} (${formatINR(pendingDelete.amount)}).`,
      );
      setPendingDelete(null);
    } catch {
      pushToast('error', 'Failed to delete expense.');
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveBudget = async (amount: number) => {
    if (!user) return;
    try {
      await saveUserBudget({
        userId: user.uid,
        monthlyBudget: amount,
        exists: userBudget !== null,
      });
      pushToast('success', `Monthly budget set to ${formatINR(amount)}.`);
    } catch (err) {
      pushToast('error', 'Failed to update monthly budget.');
      throw err;
    }
  };

  const handleQuickSelectScene = (
    category: ExpenseCategory,
    suggestedAmount: number,
  ) => {
    setPrefillTrigger({ category, amount: suggestedAmount, nonce: Date.now() });
    document.getElementById('add-expense')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSaveInstagram = (rawHandle: string) => {
    if (!user) return;
    const saved = saveInstagramHandle(user.uid, rawHandle);
    setInstagramHandle(saved);
    if (saved) {
      pushToast('success', `Linked Instagram profile @${saved}.`);
    } else {
      pushToast('success', `Reset Instagram link to ${OFFICIAL_INSTAGRAM.displayHandle}.`);
    }
  };

  const monthLabel = formatMonthLabel(selectedMonth);
  const studentFirstName = user?.displayName?.split(' ')[0] || 'Student';

  const handleExportCSV = () => {
    downloadMonthlyCSV(selectedMonth, monthExpenses);
    pushToast('success', `Exported ${monthLabel} expenses as CSV.`);
  };

  const handleDownloadReport = () => {
    if (!user) return;
    downloadMonthlyReport({
      monthISO: selectedMonth,
      monthLabel,
      expenses: monthExpenses,
      monthlyBudget: userBudget?.monthlyBudget ?? null,
      studentName: user.displayName || 'Bennett Student',
      studentEmail: user.email || '',
    });
    pushToast('success', `Downloaded ${monthLabel} expense statement.`);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E6E1D8] rounded-2xl p-6 space-y-3 shadow-xs">
          <div className="h-5 w-44 bg-[#F0EFED] rounded animate-pulse" />
          <div className="h-4 w-64 bg-[#FAF8F4] rounded animate-pulse" />
          <div className="h-10 w-full bg-[#F0EFED] rounded-xl animate-pulse mt-4" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        loading={authLoading}
        error={authError}
        onSignIn={handleSignIn}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#29262A] flex flex-col lg:flex-row pb-16 lg:pb-0">
      <Sidebar
        user={user}
        activeNav={activeNav}
        instagramHandle={instagramHandle}
        onNavigate={handleNavigate}
        onOpenBudget={handleOpenBudget}
        onOpenSettings={() => setSettingsOpen(true)}
        onSignOut={handleSignOut}
      />

      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Top Dashboard Greeting + Month Selector + Notification Icon */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#29262A]">
                {getGreetingText()}, {studentFirstName}.
              </h1>
              <p className="text-xs sm:text-sm text-[#6B646D] mt-0.5">
                Your campus finances, beautifully organized.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
              {/* Voice Assistant Quick Launch */}
              <button
                type="button"
                onClick={() => setVoiceOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#FAF8F4] bg-[#641D32] hover:bg-[#401522] border border-[#C6A66B]/45 rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0"
              >
                <Mic className="w-3.5 h-3.5 text-[#C6A66B]" aria-hidden="true" />
                <span>Voice Assistant</span>
              </button>

              {/* Month Selector */}
              <div className="inline-flex items-center bg-white border border-[#E6E1D8] rounded-xl p-1 shadow-xs">
                <button
                  type="button"
                  onClick={() => setSelectedMonth(shiftMonthISO(selectedMonth, -1))}
                  aria-label="Previous month"
                  className="p-1.5 text-[#5C565E] hover:text-[#641D32] hover:bg-[#FAF8F4] rounded-lg transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <label htmlFor="header-month-picker" className="sr-only">
                  Select month
                </label>
                <input
                  id="header-month-picker"
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => {
                    if (e.target.value) setSelectedMonth(e.target.value);
                  }}
                  className="px-2 py-0.5 font-display text-xs sm:text-sm font-semibold text-[#29262A] bg-transparent border-0 focus:outline-none cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => setSelectedMonth(shiftMonthISO(selectedMonth, 1))}
                  aria-label="Next month"
                  className="p-1.5 text-[#5C565E] hover:text-[#641D32] hover:bg-[#FAF8F4] rounded-lg transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Notification Icon + Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((prev) => !prev)}
                  aria-label="Budget alerts and notifications"
                  aria-expanded={notificationsOpen}
                  className={`p-2.5 rounded-xl border transition-colors ${
                    hasAlertNotification
                      ? 'bg-[#641D32] text-[#FAF8F4] border-[#641D32]'
                      : 'bg-white text-[#29262A] border-[#E6E1D8] hover:border-[#C6A66B]'
                  }`}
                >
                  <Bell className="w-4 h-4" />
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 mt-2 w-72 bg-white border border-[#E6E1D8] rounded-2xl shadow-lg p-4 z-40">
                    <div className="flex items-center justify-between mb-2.5">
                      <p className="text-xs font-semibold text-[#29262A]">
                        Budget Alerts
                      </p>
                      <button
                        type="button"
                        onClick={() => setNotificationsOpen(false)}
                        className="text-[11px] text-[#6B646D] hover:text-[#29262A]"
                      >
                        Close
                      </button>
                    </div>
                    <div className="space-y-2">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          className="p-3 rounded-xl bg-[#FAF8F4] border border-[#E6E1D8]"
                        >
                          <p
                            className={`text-xs font-semibold ${
                              n.alert ? 'text-[#641D32]' : 'text-[#29262A]'
                            }`}
                          >
                            {n.title}
                          </p>
                          <p className="text-[11px] text-[#6B646D] mt-0.5">
                            {n.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 1. Deep Burgundy Hero Section */}
          <MonthlyOverviewCard
            selectedMonth={selectedMonth}
            totalSpent={totalSpent}
            previousMonthSpent={previousMonthSpent}
            transactionCount={monthExpenses.length}
            activeDaysCount={activeDaysCount}
            avgDailySpending={avgDailySpending}
            monthlyBudget={userBudget?.monthlyBudget ?? null}
            budgetEditTrigger={budgetEditTrigger}
            onSaveBudget={handleSaveBudget}
            onExportCSV={handleExportCSV}
            onDownloadReport={handleDownloadReport}
          />

          {/* 2. Add Expense (3 primary inputs: Date, Category, Amount in ₹) */}
          <AddExpenseForm
            prefillTrigger={prefillTrigger}
            onAddExpense={handleAddExpense}
          />

          {/* 3. Five Category-Wise Spending Summary Cards */}
          <CategorySummaryGrid
            expenses={monthExpenses}
            totalSpent={totalSpent}
            activeCategoryFilter={categoryFilter}
            onSelectCategoryFilter={setCategoryFilter}
          />

          {/* 4. Advanced Financial Analytics (Bar, Doughnut, Line, Calendar, Monthly Comparison) */}
          <AnalyticsCharts
            selectedMonth={selectedMonth}
            monthExpenses={monthExpenses}
            allExpenses={allExpenses}
            totalSpent={totalSpent}
            avgDailySpending={avgDailySpending}
            onSelectMonth={setSelectedMonth}
          />

          {/* 5. CAMPUS FIN — Smart Financial Assistant */}
          <CampusFinPanel
            selectedMonth={selectedMonth}
            monthExpenses={monthExpenses}
            previousMonthSpent={previousMonthSpent}
            totalSpent={totalSpent}
            avgDailySpending={avgDailySpending}
            monthlyBudget={userBudget?.monthlyBudget ?? null}
            onOpenBudgetEditor={handleOpenBudget}
            onOpenVoiceAssistant={() => setVoiceOpen(true)}
          />

          {/* 6. Bennett Campus Spaces */}
          <CampusGalleryStrip onQuickSelectScene={handleQuickSelectScene} />

          {/* 7. Expense History with Expand/Collapse Date Grouping */}
          <ExpenseHistory
            expenses={monthExpenses}
            monthLabel={monthLabel}
            loading={expensesLoading}
            categoryFilter={categoryFilter}
            onCategoryFilterChange={setCategoryFilter}
            onEditExpense={handleEditExpense}
            onRequestDelete={setPendingDelete}
          />

          {/* Editorial Campus Footer with Instagram Link */}
          <footer className="pt-4 pb-2 border-t border-[#E6E1D8] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#6B646D]">
            <p>
              BENNETT CAMPUS · Student Finance · Greater Noida
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={OFFICIAL_INSTAGRAM.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-[#641D32] hover:text-[#401522] transition-colors"
              >
                <Instagram className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Bennett University ({OFFICIAL_INSTAGRAM.displayHandle})</span>
                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
              </a>
              {instagramHandle && (
                <a
                  href={getInstagramProfileUrl(instagramHandle)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#E6E1D8] hover:border-[#C6A66B] font-medium text-[#29262A] transition-colors"
                >
                  <Instagram className="w-3 h-3 text-[#641D32]" aria-hidden="true" />
                  <span>@{instagramHandle}</span>
                  <ArrowUpRight className="w-3 h-3 text-[#6B646D]" aria-hidden="true" />
                </a>
              )}
            </div>
          </footer>
        </div>
      </main>

      <AccountSettingsModal
        open={settingsOpen}
        user={user}
        monthlyBudget={userBudget?.monthlyBudget ?? null}
        instagramHandle={instagramHandle}
        onSaveInstagramHandle={handleSaveInstagram}
        onClose={() => setSettingsOpen(false)}
        onEditBudget={handleOpenBudget}
        onExportCSV={handleExportCSV}
        onDownloadReport={handleDownloadReport}
        onSignOut={handleSignOut}
      />

      <VoiceAssistantModal
        open={voiceOpen}
        selectedMonth={selectedMonth}
        monthExpenses={monthExpenses}
        previousMonthSpent={previousMonthSpent}
        totalSpent={totalSpent}
        avgDailySpending={avgDailySpending}
        monthlyBudget={userBudget?.monthlyBudget ?? null}
        onClose={() => setVoiceOpen(false)}
        onAddExpense={handleAddExpense}
        onSaveBudget={handleSaveBudget}
        onSelectCategoryFilter={setCategoryFilter}
      />

      <ConfirmModal
        expense={pendingDelete}
        deleting={deleting}
        onCancel={() => !deleting && setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DashboardApp />
    </ErrorBoundary>
  );
}
