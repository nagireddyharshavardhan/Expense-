"use client";

import React, { useState } from "react";
import {
  ArrowDownUp,
  Camera,
  Download,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { PAYMENT_METHODS } from "@/lib/constants";
import { formatMinorCurrency, formatMonthLabel, getRecentMonths } from "@/lib/format";
import type { CategoryDTO, TransactionDTO, TransactionFilters } from "@/lib/types";
import { CategoryIcon } from "./category-icon";

interface TransactionsViewProps {
  transactions: TransactionDTO[];
  categories: CategoryDTO[];
  filters: TransactionFilters;
  loading: boolean;
  onChangeFilters: (next: Partial<TransactionFilters>) => void;
  onResetFilters: () => void;
  onAddTransaction: () => void;
  onEditTransaction: (tx: TransactionDTO) => void;
  onDeleteTransaction: (tx: TransactionDTO) => void;
  onExportCsv: () => void;
}

export function TransactionsView({
  transactions,
  categories,
  filters,
  loading,
  onChangeFilters,
  onResetFilters,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onExportCsv,
}: TransactionsViewProps) {
  const [previewReceipt, setPreviewReceipt] = useState<{
    title: string;
    image: string;
  } | null>(null);
  const monthOptions = getRecentMonths(12);

  const hasActiveFilter =
    filters.type !== "ALL" ||
    filters.categoryId !== "ALL" ||
    filters.paymentMethod !== "ALL" ||
    filters.search.trim() !== "";

  return (
    <div className="space-y-4">
      {/* Search + Filters Bar */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={filters.search}
              onChange={(e) => onChangeFilters({ search: e.target.value })}
              placeholder="Search merchant, title, category, or notes..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={onAddTransaction}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add Entry</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          <select
            aria-label="Filter by month"
            value={filters.month}
            onChange={(e) => onChangeFilters({ month: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">All Months</option>
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by type"
            value={filters.type}
            onChange={(e) =>
              onChangeFilters({
                type: e.target.value as TransactionFilters["type"],
              })
            }
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">All Types</option>
            <option value="EXPENSE">Expenses Only</option>
            <option value="INCOME">Income Only</option>
          </select>

          <select
            aria-label="Filter by category"
            value={filters.categoryId}
            onChange={(e) => onChangeFilters({ categoryId: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.type === "EXPENSE" ? "Exp" : "Inc"})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by payment method"
            value={filters.paymentMethod}
            onChange={(e) => onChangeFilters({ paymentMethod: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">All Payment Methods</option>
            {PAYMENT_METHODS.map((pm) => (
              <option key={pm} value={pm}>
                {pm}
              </option>
            ))}
          </select>

          <div className="col-span-2 sm:col-span-1 flex items-center gap-1.5">
            <select
              aria-label="Sort transactions"
              value={`${filters.sortBy}:${filters.sortOrder}`}
              onChange={(e) => {
                const [sortBy, sortOrder] = e.target.value.split(":") as [
                  TransactionFilters["sortBy"],
                  TransactionFilters["sortOrder"]
                ];
                onChangeFilters({ sortBy, sortOrder });
              }}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none"
            >
              <option value="date:desc">Newest first</option>
              <option value="date:asc">Oldest first</option>
              <option value="amount:desc">Highest amount</option>
              <option value="amount:asc">Lowest amount</option>
              <option value="title:asc">Title A–Z</option>
            </select>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={onResetFilters}
                title="Reset filters"
                className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
                aria-label="Reset filters"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results summary strip */}
      <div className="flex items-center justify-between px-1 text-xs text-slate-500">
        <span className="flex items-center gap-1.5 font-medium">
          <ArrowDownUp className="h-3.5 w-3.5" />
          Showing {transactions.length} transaction
          {transactions.length === 1 ? "" : "s"}
        </span>
      </div>

      {/* Table (Desktop) / Cards (Mobile) */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-12 rounded-xl bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-base font-bold text-slate-800">
              No matching transactions
            </p>
            <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
              Try clearing your search or filters, or record a new expense or
              income entry.
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Clear Filters
                </button>
              )}
              <button
                type="button"
                onClick={onAddTransaction}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Transaction</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 pl-5 pr-3">Transaction</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">Payment</th>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3 text-right">Amount</th>
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {transactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 pl-5 pr-3">
                        <div className="flex items-center gap-3">
                          <span
                            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                            style={{
                              backgroundColor: `${tx.category.color}1c`,
                              color: tx.category.color,
                            }}
                          >
                            <CategoryIcon
                              name={tx.category.icon}
                              className="h-4 w-4"
                            />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-slate-900 truncate max-w-60">
                                {tx.title}
                              </span>
                              {tx.isRecurring && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                  <Repeat className="h-2.5 w-2.5" />
                                  Recurring
                                </span>
                              )}
                              {tx.receiptImage && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewReceipt({
                                      title: tx.title,
                                      image: tx.receiptImage!,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                                >
                                  <Camera className="h-2.5 w-2.5" />
                                  Receipt
                                </button>
                              )}
                            </div>
                            {tx.notes && (
                              <p className="text-xs text-slate-400 truncate max-w-72">
                                {tx.notes}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
                          style={{
                            backgroundColor: `${tx.category.color}15`,
                            color: tx.category.color,
                          }}
                        >
                          {tx.category.name}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-xs font-medium text-slate-600">
                        {tx.paymentMethod}
                      </td>
                      <td className="py-3.5 px-3 text-xs font-medium text-slate-500 tabular-nums">
                        {tx.date.slice(0, 10)}
                      </td>
                      <td
                        className={`py-3.5 px-3 text-right font-bold tabular-nums ${
                          tx.type === "INCOME"
                            ? "text-emerald-600"
                            : "text-slate-900"
                        }`}
                      >
                        {tx.type === "INCOME" ? "+" : "-"}
                        {formatMinorCurrency(tx.amountMinor, tx.currency)}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                            aria-label={`Edit ${tx.title}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            aria-label={`Delete ${tx.title}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {transactions.map((tx) => (
                <li key={tx.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                        style={{
                          backgroundColor: `${tx.category.color}1c`,
                          color: tx.category.color,
                        }}
                      >
                        <CategoryIcon
                          name={tx.category.icon}
                          className="h-4 w-4"
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {tx.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          {tx.category.name} · {tx.paymentMethod}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p
                        className={`text-sm font-bold tabular-nums ${
                          tx.type === "INCOME"
                            ? "text-emerald-600"
                            : "text-slate-900"
                        }`}
                      >
                        {tx.type === "INCOME" ? "+" : "-"}
                        {formatMinorCurrency(tx.amountMinor, tx.currency)}
                      </p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {tx.date.slice(0, 10)}
                      </p>
                    </div>
                  </div>

                  {tx.notes && (
                    <p className="text-xs text-slate-500 pl-13">{tx.notes}</p>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    {tx.receiptImage && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewReceipt({
                            title: tx.title,
                            image: tx.receiptImage!,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                      >
                        <Camera className="h-3 w-3" />
                        <span>Receipt</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(tx)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Delete</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {previewReceipt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewReceipt(null);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                Receipt — {previewReceipt.title}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewReceipt(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label="Close receipt preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="bg-slate-100 p-4 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewReceipt.image}
                alt={`Receipt for ${previewReceipt.title}`}
                className="max-h-[70vh] w-auto rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
