"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Database,
  Download,
  LayoutDashboard,
  ListFilter,
  Loader2,
  LogOut,
  PiggyBank,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Trash2,
  Wallet,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { CURRENCIES, type CurrencyCode, type TransactionTypeValue } from "@/lib/constants";
import { formatMonthLabel, getMonthKey, getRecentMonths } from "@/lib/format";
import type {
  BudgetResponseDTO,
  CategoryDTO,
  SummaryDTO,
  TransactionDTO,
  TransactionFilters,
} from "@/lib/types";
import { AuthScreen } from "./auth-screen";
import { BudgetsView } from "./budgets-view";
import { CategoryModal } from "./category-modal";
import { DashboardView } from "./dashboard-view";
import { PwaInstallBanner, usePwaInstall } from "./pwa-register";
import { useToast } from "./toast-provider";
import { TransactionModal } from "./transaction-modal";
import { TransactionsView } from "./transactions-view";

type ActiveTab = "dashboard" | "transactions" | "budgets";

interface ConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  variant: "danger" | "primary";
  onConfirm: () => Promise<void>;
}

interface ExpenseAppProps {
  initialUser: SessionUser | null;
}

export function ExpenseApp({ initialUser }: ExpenseAppProps) {
  const { toast } = useToast();
  const pwa = usePwaInstall();

  const [user, setUser] = useState<SessionUser | null>(initialUser);

  const currentMonth = useMemo(() => getMonthKey(new Date()), []);
  const monthOptions = useMemo(() => getRecentMonths(12), []);

  const [activeTab, setActiveTab] = useState<ActiveTab>("dashboard");
  const [currency, setCurrency] = useState<CurrencyCode>("INR");
  const [filters, setFilters] = useState<TransactionFilters>({
    month: currentMonth,
    type: "ALL",
    categoryId: "ALL",
    paymentMethod: "ALL",
    search: "",
    sortBy: "date",
    sortOrder: "desc",
  });

  const [summary, setSummary] = useState<SummaryDTO | null>(null);
  const [transactions, setTransactions] = useState<TransactionDTO[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [budget, setBudget] = useState<BudgetResponseDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionDTO | null>(null);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryDTO | null>(null);
  const [defaultCatType, setDefaultCatType] = useState<TransactionTypeValue>("EXPENSE");
  const [preferredCategoryId, setPreferredCategoryId] = useState<string | null>(null);

  const [mobileDataSheetOpen, setMobileDataSheetOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const buildFilterQuery = useCallback(
    (f: TransactionFilters, baseCurr: CurrencyCode) => {
      const qs = new URLSearchParams();
      if (f.month) qs.set("month", f.month);
      if (f.type !== "ALL") qs.set("type", f.type);
      if (f.categoryId !== "ALL") qs.set("categoryId", f.categoryId);
      if (f.paymentMethod !== "ALL") qs.set("paymentMethod", f.paymentMethod);
      if (f.search.trim()) qs.set("search", f.search.trim());
      qs.set("sortBy", f.sortBy);
      qs.set("sortOrder", f.sortOrder);
      qs.set("baseCurrency", baseCurr);
      return qs.toString();
    },
    []
  );

  const fetchAll = useCallback(
    async (silent = false, signal?: AbortSignal) => {
      if (!user) return;
      if (silent) setRefreshing(true);
      else setLoading(true);

      try {
        const query = buildFilterQuery(filters, currency);
        const budgetMonth = filters.month === "ALL" ? currentMonth : filters.month;

        const [summaryRes, txRes, catRes, budgetRes] = await Promise.all([
          fetch(`/api/summary?${query}`, { cache: "no-store", signal }),
          fetch(`/api/transactions?${query}`, { cache: "no-store", signal }),
          fetch("/api/categories", { cache: "no-store", signal }),
          fetch(`/api/budgets?month=${budgetMonth}&baseCurrency=${currency}`, {
            cache: "no-store",
            signal,
          }),
        ]);

        if (
          summaryRes.status === 401 ||
          txRes.status === 401 ||
          catRes.status === 401 ||
          budgetRes.status === 401
        ) {
          setUser(null);
          return;
        }

        if (!summaryRes.ok || !txRes.ok || !catRes.ok || !budgetRes.ok) {
          throw new Error("Failed to load ledger data");
        }

        const [summaryData, txData, catData, budgetData] = await Promise.all([
          summaryRes.json(),
          txRes.json(),
          catRes.json(),
          budgetRes.json(),
        ]);

        setSummary(summaryData);
        setTransactions(txData.transactions ?? []);
        setCategories(catData.categories ?? []);
        setBudget(budgetData);
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        console.error(err);
        toast({
          title: "Could not sync data",
          description: "Please verify the server and database connection.",
          variant: "error",
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, buildFilterQuery, filters, currency, currentMonth, toast]
  );

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetchAll(summary !== null, controller.signal);
    }, filters.search ? 180 : 0);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, filters, currency]);

  const updateFilters = (next: Partial<TransactionFilters>) => {
    setFilters((prev) => ({ ...prev, ...next }));
  };

  const resetFilters = () => {
    setFilters({
      month: currentMonth,
      type: "ALL",
      categoryId: "ALL",
      paymentMethod: "ALL",
      search: "",
      sortBy: "date",
      sortOrder: "desc",
    });
  };

  const openAddTx = () => {
    setEditingTx(null);
    setPreferredCategoryId(null);
    setTxModalOpen(true);
  };

  const openEditTx = (tx: TransactionDTO) => {
    setEditingTx(tx);
    setPreferredCategoryId(null);
    setTxModalOpen(true);
  };

  const handleTxSaved = async (saved: TransactionDTO, mode: "create" | "edit") => {
    toast({
      title: mode === "create" ? "Transaction added" : "Transaction updated",
      description: `${saved.title} synced to database.`,
      variant: "success",
    });
    await fetchAll(true);
  };

  const requestDeleteTx = (tx: TransactionDTO) => {
    setConfirmDialog({
      title: "Delete Transaction",
      description: `Remove "${tx.title}" permanently from your ledger?`,
      confirmLabel: "Delete",
      variant: "danger",
      onConfirm: async () => {
        const res = await fetch(`/api/transactions/${tx.id}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          toast({
            title: "Delete failed",
            description: err.error || "Could not delete transaction.",
            variant: "error",
          });
          return;
        }
        setTransactions((prev) => prev.filter((item) => item.id !== tx.id));
        toast({
          title: "Transaction deleted",
          description: `"${tx.title}" was removed.`,
          variant: "info",
        });
        await fetchAll(true);
      },
    });
  };

  const handleSaveBudget = async (payload: {
    month: string;
    totalBudget: number;
    categoryBudgets: Array<{ categoryId: string; limitAmount: number }>;
  }) => {
    const res = await fetch("/api/budgets", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({
        title: "Failed to save budget",
        description: data.error || "Please check your inputs.",
        variant: "error",
      });
      return;
    }
    setBudget(data);
    toast({
      title: "Budget plan saved",
      description: `Updated limits for ${formatMonthLabel(payload.month)}.`,
      variant: "success",
    });
    await fetchAll(true);
  };

  const handleCategorySaved = async (
    cat: CategoryDTO,
    mode: "create" | "edit"
  ) => {
    if (mode === "create") {
      setCategories((prev) => [...prev, cat]);
      if (txModalOpen) {
        setPreferredCategoryId(cat.id);
      }
    }
    toast({
      title: mode === "create" ? "Category created" : "Category updated",
      description: `${cat.name} is ready to use.`,
      variant: "success",
    });
    await fetchAll(true);
  };

  const requestDeleteCategory = (cat: CategoryDTO) => {
    setConfirmDialog({
      title: "Delete Category",
      description: `Delete "${cat.name}"? Categories that still have transactions cannot be deleted until reassigned.`,
      confirmLabel: "Delete Category",
      variant: "danger",
      onConfirm: async () => {
        const res = await fetch(`/api/categories/${cat.id}`, {
          method: "DELETE",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast({
            title: "Cannot delete category",
            description: data.error || "Category is currently in use.",
            variant: "error",
          });
          return;
        }
        toast({
          title: "Category deleted",
          description: `"${cat.name}" was removed.`,
          variant: "info",
        });
        await fetchAll(true);
      },
    });
  };

  const requestSeedAction = (action: "sample" | "fresh") => {
    setMobileDataSheetOpen(false);
    setConfirmDialog({
      title:
        action === "sample"
          ? "Reset & Load Sample Data"
          : "Start Fresh (Clear Ledger)",
      description:
        action === "sample"
          ? "This replaces your current transactions and budgets with a curated 3-month sample dataset."
          : "This deletes all existing transactions and monthly budgets while keeping default categories ready for your own entries.",
      confirmLabel: action === "sample" ? "Load Sample Data" : "Clear All Data",
      variant: action === "fresh" ? "danger" : "primary",
      onConfirm: async () => {
        const res = await fetch("/api/seed", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        });
        if (!res.ok) {
          toast({
            title: "Action failed",
            description: "Could not reset database.",
            variant: "error",
          });
          return;
        }
        resetFilters();
        toast({
          title:
            action === "sample" ? "Sample data loaded" : "Ledger cleared",
          description:
            action === "sample"
              ? "3 months of realistic transactions & budgets restored."
              : "You now have a clean slate.",
          variant: "success",
        });
        await fetchAll(true);
      },
    });
  };

  const handleExportCsv = () => {
    const query = buildFilterQuery(filters, currency);
    const link = document.createElement("a");
    link.href = `/api/export?${query}`;
    link.download = "";
    document.body.appendChild(link);
    link.click();
    link.remove();
    toast({
      title: "Exporting CSV",
      description: "Downloading your filtered transactions.",
      variant: "info",
    });
  };

  const handleLogout = async () => {
    setMobileDataSheetOpen(false);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
    setSummary(null);
    setTransactions([]);
    setCategories([]);
    setBudget(null);
  };

  const handleSyncRecurring = async () => {
    setMobileDataSheetOpen(false);
    const targetMonth = filters.month === "ALL" ? currentMonth : filters.month;
    try {
      const res = await fetch("/api/transactions/recurring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: targetMonth }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Sync failed",
          description: data?.error || "Could not sync recurring entries.",
          variant: "error",
        });
        return;
      }
      toast({
        title:
          data.createdCount > 0
            ? `Added ${data.createdCount} recurring transaction(s)`
            : "Recurring transactions up to date",
        description: `Checked recurring items for ${formatMonthLabel(targetMonth)}.`,
        variant: data.createdCount > 0 ? "success" : "info",
      });
      if (data.createdCount > 0) {
        await fetchAll(true);
      }
    } catch {
      toast({
        title: "Network error",
        description: "Could not sync recurring transactions.",
        variant: "error",
      });
    }
  };

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "dashboard", label: "Overview", icon: LayoutDashboard },
    { id: "transactions", label: "Transactions", icon: ListFilter },
    { id: "budgets", label: "Budgets & Categories", icon: PiggyBank },
  ];

  const activeBudgetMonth =
    filters.month === "ALL" ? currentMonth : filters.month;

  if (!user) {
    return (
      <AuthScreen
        onAuthenticated={(authenticatedUser) => {
          setUser(authenticatedUser);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200/80 bg-white">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-100">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-base font-bold tracking-tight text-slate-900">
              LedgerFlow
            </span>
            <span className="block text-[11px] font-medium text-slate-400">
              Personal Finance PWA
            </span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all cursor-pointer ${
                  active
                    ? "bg-emerald-50 text-emerald-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${
                    active ? "text-emerald-600" : "text-slate-400"
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-2.5">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-slate-900">
                {user.name}
              </p>
              <p className="truncate text-[11px] text-slate-500">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-rose-600 cursor-pointer shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
          <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace Data
          </p>
          <button
            type="button"
            onClick={handleSyncRecurring}
            className="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Repeat className="h-3.5 w-3.5 text-emerald-600" />
            <span>Sync Recurring</span>
          </button>
          <button
            type="button"
            onClick={() => requestSeedAction("sample")}
            className="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
            <span>Load Sample Data</span>
          </button>
          <button
            type="button"
            onClick={() => requestSeedAction("fresh")}
            className="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Start Fresh</span>
          </button>

          <PwaInstallBanner
            canInstall={pwa.canInstall}
            isInstalled={pwa.isInstalled}
            onInstall={async () => {
              const ok = await pwa.promptInstall();
              if (ok) {
                toast({
                  title: "App installed",
                  description: "LedgerFlow was added to your device.",
                });
              }
            }}
          />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 pb-20 lg:pb-8">
        {/* Topbar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex lg:hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <Wallet className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-base sm:text-lg font-bold text-slate-900">
                  {activeTab === "dashboard"
                    ? "Financial Overview"
                    : activeTab === "transactions"
                    ? "Transactions"
                    : "Budgets & Categories"}
                </h1>
              </div>
              {refreshing && (
                <RefreshCw
                  className="h-3.5 w-3.5 animate-spin text-emerald-600 shrink-0"
                  aria-label="Syncing"
                />
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Month selector */}
              <select
                aria-label="Active month"
                value={filters.month}
                onChange={(e) => updateFilters({ month: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-2.5 sm:px-3 py-2 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
              >
                <option value="ALL">All Months</option>
                {monthOptions.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>

              {/* Base display currency */}
              <select
                aria-label="Display currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="rounded-xl border border-slate-200 bg-white px-2 sm:px-2.5 py-2 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={openAddTx}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 sm:px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Add Transaction</span>
                <span className="sm:hidden">Add</span>
              </button>
            </div>
          </div>
        </header>

        {/* Active View Content */}
        <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
          {activeTab === "dashboard" && (
            <DashboardView
              summary={summary}
              recentTransactions={transactions}
              loading={loading}
              currency={currency}
              onAddTransaction={openAddTx}
              onEditTransaction={openEditTx}
              onDeleteTransaction={requestDeleteTx}
              onNavigateTransactions={() => setActiveTab("transactions")}
              onNavigateBudgets={() => setActiveTab("budgets")}
            />
          )}

          {activeTab === "transactions" && (
            <TransactionsView
              transactions={transactions}
              categories={categories}
              filters={filters}
              loading={loading}
              onChangeFilters={updateFilters}
              onResetFilters={resetFilters}
              onAddTransaction={openAddTx}
              onEditTransaction={openEditTx}
              onDeleteTransaction={requestDeleteTx}
              onExportCsv={handleExportCsv}
            />
          )}

          {activeTab === "budgets" && (
            <BudgetsView
              month={activeBudgetMonth}
              currency={currency}
              budget={budget}
              categories={categories}
              loading={loading}
              onSaveBudget={handleSaveBudget}
              onAddCategory={() => {
                setEditingCat(null);
                setCatModalOpen(true);
              }}
              onEditCategory={(cat) => {
                setEditingCat(cat);
                setCatModalOpen(true);
              }}
              onDeleteCategory={requestDeleteCategory}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden"
      >
        <div className="grid grid-cols-4 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                  active ? "text-emerald-600" : "text-slate-500"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="truncate max-w-20">
                  {item.id === "budgets" ? "Budgets" : item.label}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileDataSheetOpen(true)}
            className="flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-slate-500 cursor-pointer"
          >
            <Database className="h-5 w-5" />
            <span>Data</span>
          </button>
        </div>
      </nav>

      {/* Mobile Data & PWA Actions Sheet */}
      {mobileDataSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-slate-950/50 backdrop-blur-xs lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileDataSheetOpen(false);
          }}
        >
          <div className="w-full rounded-t-3xl bg-white p-6 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 truncate">
                  {user.name}
                </h3>
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
            <button
              type="button"
              onClick={handleSyncRecurring}
              className="flex w-full items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700"
            >
              <Repeat className="h-4 w-4 text-emerald-600" />
              <span>Sync Recurring Transactions</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileDataSheetOpen(false);
                handleExportCsv();
              }}
              className="flex w-full items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700"
            >
              <Download className="h-4 w-4" />
              <span>Export Filtered CSV</span>
            </button>
            <button
              type="button"
              onClick={() => requestSeedAction("sample")}
              className="flex w-full items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset / Load Sample Data</span>
            </button>
            <button
              type="button"
              onClick={() => requestSeedAction("fresh")}
              className="flex w-full items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"
            >
              <Trash2 className="h-4 w-4" />
              <span>Start Fresh (Clear All)</span>
            </button>
            <PwaInstallBanner
              canInstall={pwa.canInstall}
              isInstalled={pwa.isInstalled}
              onInstall={async () => {
                setMobileDataSheetOpen(false);
                await pwa.promptInstall();
              }}
            />
            <button
              type="button"
              onClick={() => setMobileDataSheetOpen(false)}
              className="w-full rounded-xl bg-slate-100 py-3 text-sm font-semibold text-slate-700"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Transaction Add/Edit Modal */}
      {txModalOpen && (
        <TransactionModal
          key={editingTx?.id ?? "new-tx"}
          initialTransaction={editingTx}
          categories={categories}
          defaultCurrency={currency}
          preferredCategoryId={preferredCategoryId}
          onClearPreferredCategory={() => setPreferredCategoryId(null)}
          onCreateCategory={(txType) => {
            setEditingCat(null);
            setDefaultCatType(txType);
            setCatModalOpen(true);
          }}
          onClose={() => {
            setTxModalOpen(false);
            setPreferredCategoryId(null);
          }}
          onSaved={handleTxSaved}
        />
      )}

      {/* Category Add/Edit Modal */}
      {catModalOpen && (
        <CategoryModal
          key={editingCat?.id ?? `new-cat-${defaultCatType}`}
          initialCategory={editingCat}
          defaultType={defaultCatType}
          onClose={() => setCatModalOpen(false)}
          onSaved={handleCategorySaved}
        />
      )}

      {/* Confirmation Dialog */}
      {confirmDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
          role="alertdialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {confirmDialog.title}
              </h3>
              <p className="mt-1.5 text-xs leading-5 text-slate-600">
                {confirmDialog.description}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmDialog(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  setConfirmBusy(true);
                  try {
                    await confirmDialog.onConfirm();
                  } finally {
                    setConfirmBusy(false);
                    setConfirmDialog(null);
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60 ${
                  confirmDialog.variant === "danger"
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {confirmBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{confirmDialog.confirmLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
