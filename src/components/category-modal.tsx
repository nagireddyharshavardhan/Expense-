"use client";

import React, { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import {
  CATEGORY_COLOR_OPTIONS,
  CATEGORY_ICON_OPTIONS,
  type TransactionTypeValue,
} from "@/lib/constants";
import type { CategoryDTO } from "@/lib/types";
import { CategoryIcon } from "./category-icon";

interface CategoryModalProps {
  initialCategory: CategoryDTO | null;
  defaultType?: TransactionTypeValue;
  onClose: () => void;
  onSaved: (category: CategoryDTO, mode: "create" | "edit") => void;
}

export function CategoryModal({
  initialCategory,
  defaultType = "EXPENSE",
  onClose,
  onSaved,
}: CategoryModalProps) {
  const isEdit = Boolean(initialCategory);
  const hasTransactions = (initialCategory?._count?.transactions ?? 0) > 0;

  const [name, setName] = useState(initialCategory?.name ?? "");
  const [type, setType] = useState<TransactionTypeValue>(
    initialCategory?.type ?? defaultType
  );
  const [color, setColor] = useState<string>(
    initialCategory?.color ?? CATEGORY_COLOR_OPTIONS[0]
  );
  const [icon, setIcon] = useState<string>(initialCategory?.icon ?? "Utensils");
  const [monthlyBudget, setMonthlyBudget] = useState(
    initialCategory?.monthlyBudget !== null &&
      initialCategory?.monthlyBudget !== undefined
      ? String(initialCategory.monthlyBudget)
      : ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg("Category name is required.");
      return;
    }

    let parsedBudget: number | null = null;
    if (type === "EXPENSE" && monthlyBudget.trim() !== "") {
      const val = Number(monthlyBudget);
      if (!Number.isFinite(val) || val < 0) {
        setErrorMsg("Monthly budget must be a valid non-negative number.");
        return;
      }
      parsedBudget = Math.round(val * 100) / 100;
    }

    setSubmitting(true);
    try {
      const url = initialCategory
        ? `/api/categories/${initialCategory.id}`
        : "/api/categories";
      const method = initialCategory ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          type,
          color,
          icon,
          monthlyBudget: type === "EXPENSE" ? parsedBudget : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "Could not save category");
        return;
      }

      onSaved(data.category, isEdit ? "edit" : "create");
      onClose();
    } catch {
      setErrorMsg("Network error while saving category.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cat-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 backdrop-blur-sm px-6 py-4">
          <h2 id="cat-modal-title" className="text-lg font-bold text-slate-900">
            {isEdit ? "Edit Category" : "Create Category"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {errorMsg}
            </div>
          )}

          {/* Preview badge */}
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <span
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl"
              style={{ backgroundColor: `${color}22`, color }}
            >
              <CategoryIcon name={icon} className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {name.trim() || "Category Preview"}
              </p>
              <p className="text-xs text-slate-500">
                {type === "EXPENSE" ? "Expense category" : "Income category"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Name *
              </label>
              <input
                type="text"
                required
                maxLength={50}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Subscriptions"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Type *
              </label>
              <select
                value={type}
                disabled={hasTransactions}
                onChange={(e) => setType(e.target.value as TransactionTypeValue)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="EXPENSE">Expense</option>
                <option value="INCOME">Income</option>
              </select>
            </div>
          </div>

          {type === "EXPENSE" && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Default Monthly Budget Limit (INR, optional)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
                placeholder="e.g. 5000"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Color
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLOR_OPTIONS.map((hex) => {
                const selected = color.toLowerCase() === hex.toLowerCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColor(hex)}
                    className={`h-8 w-8 rounded-full transition-transform cursor-pointer ${
                      selected
                        ? "ring-2 ring-offset-2 ring-slate-900 scale-110"
                        : "hover:scale-105"
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Select color ${hex}`}
                  />
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Icon
            </label>
            <div className="grid grid-cols-6 gap-2">
              {CATEGORY_ICON_OPTIONS.map((iconName) => {
                const selected = icon === iconName;
                return (
                  <button
                    key={iconName}
                    type="button"
                    onClick={() => setIcon(iconName)}
                    className={`flex h-10 items-center justify-center rounded-xl border transition-all cursor-pointer ${
                      selected
                        ? "border-emerald-600 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-500/20"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                    aria-label={`Select icon ${iconName}`}
                    title={iconName}
                  >
                    <CategoryIcon name={iconName} className="h-4 w-4" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isEdit ? "Save Category" : "Create Category"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
