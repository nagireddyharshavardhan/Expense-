"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Loader2,
  Pencil,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import type { CurrencyCode } from "@/lib/constants";
import { formatMinorCurrency, formatMonthLabel } from "@/lib/format";
import type { BudgetResponseDTO, CategoryDTO } from "@/lib/types";
import { CategoryIcon } from "./category-icon";

interface BudgetsViewProps {
  month: string;
  currency: CurrencyCode;
  budget: BudgetResponseDTO | null;
  categories: CategoryDTO[];
  loading: boolean;
  onSaveBudget: (payload: {
    month: string;
    totalBudget: number;
    categoryBudgets: Array<{ categoryId: string; limitAmount: number }>;
  }) => Promise<void>;
  onAddCategory: () => void;
  onEditCategory: (cat: CategoryDTO) => void;
  onDeleteCategory: (cat: CategoryDTO) => void;
}

function BudgetPlanForm({
  month,
  currency,
  budget,
  onSaveBudget,
}: {
  month: string;
  currency: CurrencyCode;
  budget: BudgetResponseDTO;
  onSaveBudget: BudgetsViewProps["onSaveBudget"];
}) {
  const [totalBudgetInput, setTotalBudgetInput] = useState(() =>
    String(budget.totalBudget)
  );
  const [categoryInputs, setCategoryInputs] = useState<Record<string, string>>(
    () => {
      const map: Record<string, string> = {};
      for (const item of budget.categories) {
        map[item.categoryId] = String(item.limitAmount);
      }
      return map;
    }
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const totalVal = Number(totalBudgetInput);
    if (!Number.isFinite(totalVal) || totalVal < 0) return;

    const categoryBudgets = Object.entries(categoryInputs).map(
      ([categoryId, raw]) => {
        const val = Number(raw);
        return {
          categoryId,
          limitAmount: Number.isFinite(val) && val >= 0 ? val : 0,
        };
      }
    );

    setSaving(true);
    try {
      await onSaveBudget({
        month,
        totalBudget: Math.round(totalVal * 100) / 100,
        categoryBudgets,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Monthly Budget Plan · {formatMonthLabel(month)}
          </h2>
          <p className="text-xs text-slate-500">
            Set an overall monthly ceiling and per-category spending limits
            (stored in INR base units).
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          <span>Save Budget Plan</span>
        </button>
      </div>

      {/* Overall Budget */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Overall Monthly Budget (INR)
          </label>
          <input
            type="number"
            min="0"
            step="1"
            value={totalBudgetInput}
            onChange={(e) => setTotalBudgetInput(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-bold tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        <div className="md:col-span-2 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">
              Spent so far:{" "}
              {formatMinorCurrency(budget.totalSpentMinor, currency)}
            </span>
            <span className="font-bold text-slate-900 tabular-nums">
              {budget.usagePercent}% used
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                budget.status === "exceeded"
                  ? "bg-rose-500"
                  : budget.status === "warning"
                  ? "bg-amber-500"
                  : "bg-emerald-500"
              }`}
              style={{ width: `${Math.min(budget.usagePercent, 100)}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500">
            {budget.status === "exceeded"
              ? "Alert: You have exceeded your total budget for this month."
              : budget.status === "warning"
              ? "Warning: You have crossed 80% of your monthly budget."
              : "Budget is on track for this month."}
          </p>
        </div>
      </div>

      {/* Per-category allocations */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {budget.categories.map((cat) => {
          const barColor =
            cat.status === "exceeded"
              ? "bg-rose-500"
              : cat.status === "warning"
              ? "bg-amber-500"
              : "bg-emerald-500";
          return (
            <div
              key={cat.categoryId}
              className="rounded-xl border border-slate-200/80 p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: `${cat.color}1c`,
                      color: cat.color,
                    }}
                  >
                    <CategoryIcon name={cat.icon} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900">
                      {cat.name}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      Spent: {formatMinorCurrency(cat.spentMinor, currency)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {cat.status === "exceeded" && (
                    <ShieldAlert
                      className="h-4 w-4 text-rose-500"
                      aria-label="Category over budget"
                    />
                  )}
                  {cat.status === "warning" && (
                    <AlertTriangle
                      className="h-4 w-4 text-amber-500"
                      aria-label="Category near limit"
                    />
                  )}
                  <input
                    type="number"
                    min="0"
                    step="1"
                    aria-label={`${cat.name} monthly limit`}
                    value={categoryInputs[cat.categoryId] ?? "0"}
                    onChange={(e) =>
                      setCategoryInputs((prev) => ({
                        ...prev,
                        [cat.categoryId]: e.target.value,
                      }))
                    }
                    className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-right text-xs font-semibold tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full ${barColor}`}
                  style={{ width: `${Math.min(cat.usagePercent, 100)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </form>
  );
}

export function BudgetsView({
  month,
  currency,
  budget,
  categories,
  loading,
  onSaveBudget,
  onAddCategory,
  onEditCategory,
  onDeleteCategory,
}: BudgetsViewProps) {
  const expenseCategories = categories.filter((c) => c.type === "EXPENSE");
  const incomeCategories = categories.filter((c) => c.type === "INCOME");

  const budgetFormKey = budget
    ? `${budget.month}-${budget.totalBudgetMinor}-${budget.categories
        .map((c) => `${c.categoryId}:${c.limitAmountMinor}`)
        .join(",")}`
    : "loading";

  return (
    <div className="space-y-6">
      {loading || !budget ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-4 animate-pulse">
          <div className="h-6 w-56 rounded bg-slate-200" />
          <div className="h-20 rounded-xl bg-slate-100" />
          <div className="h-36 rounded-xl bg-slate-100" />
        </div>
      ) : (
        <BudgetPlanForm
          key={budgetFormKey}
          month={month}
          currency={currency}
          budget={budget}
          onSaveBudget={onSaveBudget}
        />
      )}

      {/* Custom Categories Management */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Categories</h2>
            <p className="text-xs text-slate-500">
              Customize expense and income categories with icons and colors.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddCategory}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Category</span>
          </button>
        </div>

        <div className="space-y-5">
          {[
            { label: "Expense Categories", items: expenseCategories },
            { label: "Income Categories", items: incomeCategories },
          ].map((group) => (
            <div key={group.label} className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {group.label} ({group.items.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {group.items.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 p-3.5 hover:border-slate-300 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                        style={{
                          backgroundColor: `${cat.color}1f`,
                          color: cat.color,
                        }}
                      >
                        <CategoryIcon name={cat.icon} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {cat.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {cat._count?.transactions ?? 0} txn
                          {(cat._count?.transactions ?? 0) === 1 ? "" : "s"}
                          {cat.monthlyBudget !== null
                            ? ` · Limit ${formatMinorCurrency(
                                cat.monthlyBudgetMinor ?? 0,
                                "INR"
                              )}`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditCategory(cat)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                        aria-label={`Edit category ${cat.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCategory(cat)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        aria-label={`Delete category ${cat.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
