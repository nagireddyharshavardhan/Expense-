"use client";

import React from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CreditCard,
  Pencil,
  Plus,
  Repeat,
  ShieldAlert,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { CurrencyCode } from "@/lib/constants";
import { formatMinorCurrency } from "@/lib/format";
import type { SummaryDTO, TransactionDTO } from "@/lib/types";
import { CategoryIcon } from "./category-icon";
import { DashboardCharts } from "./dashboard-charts";

interface DashboardViewProps {
  summary: SummaryDTO | null;
  recentTransactions: TransactionDTO[];
  loading: boolean;
  currency: CurrencyCode;
  onAddTransaction: () => void;
  onEditTransaction: (tx: TransactionDTO) => void;
  onDeleteTransaction: (tx: TransactionDTO) => void;
  onNavigateTransactions: () => void;
  onNavigateBudgets: () => void;
}

export function DashboardView({
  summary,
  recentTransactions,
  loading,
  currency,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onNavigateTransactions,
  onNavigateBudgets,
}: DashboardViewProps) {
  const budgetBarWidth = Math.min(summary?.budgetUsagePercent ?? 0, 100);
  const budgetStatus = summary?.budgetStatus ?? "unset";

  const budgetBarColor =
    budgetStatus === "exceeded"
      ? "bg-rose-500"
      : budgetStatus === "warning"
      ? "bg-amber-500"
      : "bg-emerald-500";

  const budgetCardStyle =
    budgetStatus === "exceeded"
      ? "border-rose-200 bg-rose-50/40"
      : budgetStatus === "warning"
      ? "border-amber-200 bg-amber-50/40"
      : "border-slate-200/80 bg-white";

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {loading || !summary ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-32 rounded-2xl border border-slate-200/80 bg-white p-5 animate-pulse"
            >
              <div className="h-3.5 w-24 rounded bg-slate-200 mb-4" />
              <div className="h-7 w-32 rounded bg-slate-200 mb-3" />
              <div className="h-3 w-20 rounded bg-slate-100" />
            </div>
          ))
        ) : (
          <>
            {/* Total Income */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Income
                </span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <ArrowDownLeft className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                {formatMinorCurrency(summary.totalIncomeMinor, currency)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                {summary.mixedCurrencies
                  ? `Converted to ${currency}`
                  : "Inflow across selected period"}
              </p>
            </div>

            {/* Total Expenses */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Expenses
                </span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                {formatMinorCurrency(summary.totalExpensesMinor, currency)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                {summary.transactionCount} total transaction
                {summary.transactionCount === 1 ? "" : "s"}
              </p>
            </div>

            {/* Net Balance */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Net Balance
                </span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                  <TrendingUp className="h-4 w-4" />
                </span>
              </div>
              <p
                className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${
                  summary.netBalanceMinor >= 0
                    ? "text-emerald-700"
                    : "text-rose-600"
                }`}
              >
                {formatMinorCurrency(summary.netBalanceMinor, currency, {
                  showSign: true,
                })}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                {summary.savingsRate !== null
                  ? `Savings rate: ${summary.savingsRate}%`
                  : "No income recorded yet"}
              </p>
            </div>

            {/* Monthly Budget Progress */}
            <div className={`rounded-2xl border p-5 shadow-2xs ${budgetCardStyle}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Monthly Budget
                </span>
                {budgetStatus === "exceeded" ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                    <ShieldAlert className="h-3 w-3" />
                    Over Budget
                  </span>
                ) : budgetStatus === "warning" ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                    <AlertTriangle className="h-3 w-3" />
                    Near Limit
                  </span>
                ) : (
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                    <Wallet className="h-4 w-4" />
                  </span>
                )}
              </div>

              {summary.budgetLimitMinor > 0 ? (
                <>
                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <p className="text-xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {summary.budgetUsagePercent}%
                    </p>
                    <span className="text-xs font-medium text-slate-600 tabular-nums">
                      of {formatMinorCurrency(summary.budgetLimitMinor, currency)}
                    </span>
                  </div>
                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${budgetBarColor}`}
                      style={{ width: `${budgetBarWidth}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs font-medium text-slate-600 tabular-nums">
                    {summary.budgetRemainingMinor >= 0
                      ? `${formatMinorCurrency(
                          summary.budgetRemainingMinor,
                          currency
                        )} remaining`
                      : `${formatMinorCurrency(
                          Math.abs(summary.budgetRemainingMinor),
                          currency
                        )} over limit`}
                  </p>
                </>
              ) : (
                <div className="mt-2">
                  <p className="text-sm font-semibold text-slate-700">
                    No budget configured
                  </p>
                  <button
                    type="button"
                    onClick={onNavigateBudgets}
                    className="mt-2 text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                  >
                    Set monthly budget →
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Charts */}
      <DashboardCharts summary={summary} loading={loading} currency={currency} />

      {/* Bottom grid: Recent Transactions + Payment Methods */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recent Transactions */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Recent Transactions
              </h3>
              <p className="text-xs text-slate-500">
                Quick edit or delete directly from your latest activity
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateTransactions}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
            >
              View all →
            </button>
          </div>

          {loading ? (
            <div className="p-5 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between animate-pulse"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-slate-100" />
                    <div>
                      <div className="h-3.5 w-36 rounded bg-slate-200 mb-1.5" />
                      <div className="h-3 w-24 rounded bg-slate-100" />
                    </div>
                  </div>
                  <div className="h-4 w-16 rounded bg-slate-200" />
                </div>
              ))}
            </div>
          ) : recentTransactions.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-semibold text-slate-700">
                No transactions match the current filter
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Add a new transaction or switch to another month.
              </p>
              <button
                type="button"
                onClick={onAddTransaction}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Transaction</span>
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentTransactions.slice(0, 7).map((tx) => (
                <li
                  key={tx.id}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/80 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor: `${tx.category.color}1c`,
                        color: tx.category.color,
                      }}
                    >
                      <CategoryIcon name={tx.category.icon} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {tx.title}
                        </p>
                        {tx.isRecurring && (
                          <Repeat
                            className="h-3.5 w-3.5 shrink-0 text-slate-400"
                            aria-label="Recurring transaction"
                          />
                        )}
                      </div>
                      <p className="truncate text-xs text-slate-500">
                        {tx.category.name} · {tx.paymentMethod} ·{" "}
                        {tx.date.slice(0, 10)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        tx.type === "INCOME"
                          ? "text-emerald-600"
                          : "text-slate-900"
                      }`}
                    >
                      {tx.type === "INCOME" ? "+" : "-"}
                      {formatMinorCurrency(tx.amountMinor, tx.currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                      aria-label={`Edit ${tx.title}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(tx)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      aria-label={`Delete ${tx.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Payment Method Mix */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Payment Methods
              </h3>
              <p className="text-xs text-slate-500">Channel share in period</p>
            </div>
            <CreditCard className="h-4 w-4 text-slate-400" />
          </div>

          {loading || !summary ? (
            <div className="space-y-3 animate-pulse">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-8 rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : summary.paymentMethodBreakdown.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">
              No payment channel data yet.
            </p>
          ) : (
            <div className="space-y-3.5">
              {summary.paymentMethodBreakdown.map((pm) => (
                <div key={pm.method}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-700">
                      {pm.method}{" "}
                      <span className="font-normal text-slate-400">
                        ({pm.count})
                      </span>
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatMinorCurrency(pm.amountMinor, currency)}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-slate-800 transition-all duration-500"
                      style={{ width: `${Math.min(pm.percentage, 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
