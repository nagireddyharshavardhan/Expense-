"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Plus, Repeat, X } from "lucide-react";
import {
  CURRENCIES,
  CURRENCY_META,
  PAYMENT_METHODS,
  type CurrencyCode,
  type TransactionTypeValue,
} from "@/lib/constants";
import type { CategoryDTO, TransactionDTO } from "@/lib/types";
import { CategoryIcon } from "./category-icon";
import { ReceiptCapture } from "./receipt-capture";

interface TransactionModalProps {
  initialTransaction: TransactionDTO | null;
  categories: CategoryDTO[];
  defaultCurrency?: CurrencyCode;
  preferredCategoryId?: string | null;
  onClearPreferredCategory?: () => void;
  onCreateCategory?: (defaultType: TransactionTypeValue) => void;
  onClose: () => void;
  onSaved: (saved: TransactionDTO, mode: "create" | "edit") => void;
}

export function TransactionModal({
  initialTransaction,
  categories,
  defaultCurrency = "INR",
  preferredCategoryId,
  onClearPreferredCategory,
  onCreateCategory,
  onClose,
  onSaved,
}: TransactionModalProps) {
  const isEdit = Boolean(initialTransaction);

  const initialType: TransactionTypeValue =
    initialTransaction?.type ?? "EXPENSE";
  const initialCategory =
    initialTransaction?.categoryId ??
    categories.find((c) => c.type === initialType)?.id ??
    "";

  const [type, setType] = useState<TransactionTypeValue>(initialType);
  const [amount, setAmount] = useState(
    initialTransaction ? String(initialTransaction.amount) : ""
  );
  const [currency, setCurrency] = useState<CurrencyCode>(
    initialTransaction?.currency ?? defaultCurrency
  );
  const [categoryId, setCategoryId] = useState(initialCategory);
  const [paymentMethod, setPaymentMethod] = useState<string>(
    initialTransaction?.paymentMethod ?? "UPI"
  );
  const [title, setTitle] = useState(initialTransaction?.title ?? "");
  const [notes, setNotes] = useState(initialTransaction?.notes ?? "");
  const [receiptImage, setReceiptImage] = useState<string | null>(
    initialTransaction?.receiptImage ?? null
  );
  const [date, setDate] = useState(() =>
    initialTransaction
      ? initialTransaction.date.slice(0, 10)
      : new Date().toISOString().slice(0, 10)
  );
  const [isRecurring, setIsRecurring] = useState(
    initialTransaction?.isRecurring ?? false
  );

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredCategories = categories.filter((c) => c.type === type);

  const effectiveCategoryId =
    preferredCategoryId &&
    filteredCategories.some((c) => c.id === preferredCategoryId)
      ? preferredCategoryId
      : filteredCategories.some((c) => c.id === categoryId)
      ? categoryId
      : filteredCategories[0]?.id ?? "";

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleTypeChange = (nextType: TransactionTypeValue) => {
    setType(nextType);
    onClearPreferredCategory?.();
    const matching = categories.filter((c) => c.type === nextType);
    if (!matching.some((c) => c.id === categoryId)) {
      setCategoryId(matching[0]?.id ?? "");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setErrorMsg("Please enter a valid positive amount.");
      return;
    }
    if (!title.trim()) {
      setErrorMsg("Please enter a title or merchant name.");
      return;
    }
    if (!effectiveCategoryId) {
      setErrorMsg("Please select a category.");
      return;
    }
    if (!date) {
      setErrorMsg("Please select a date.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        type,
        amount: Math.round(numericAmount * 100) / 100,
        currency,
        categoryId: effectiveCategoryId,
        paymentMethod,
        title: title.trim(),
        notes: notes.trim() || null,
        receiptImage,
        date: new Date(`${date}T12:00:00.000Z`).toISOString(),
        isRecurring,
      };

      const url = initialTransaction
        ? `/api/transactions/${initialTransaction.id}`
        : "/api/transactions";
      const method = initialTransaction ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        const issueMsg = data?.details?.issues?.[0]?.message;
        setErrorMsg(issueMsg || data?.error || "Could not save transaction");
        return;
      }

      onSaved(data.transaction, isEdit ? "edit" : "create");
      onClose();
    } catch {
      setErrorMsg("Network error while saving transaction.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 backdrop-blur-sm px-6 py-4">
          <div>
            <h2 id="tx-modal-title" className="text-lg font-bold text-slate-900">
              {isEdit ? "Edit Transaction" : "Add Transaction"}
            </h2>
            <p className="text-xs text-slate-500">
              {isEdit
                ? "Update details and sync immediately with your ledger."
                : "Record an expense or income entry."}
            </p>
          </div>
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
          {/* Type toggle */}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            {(["EXPENSE", "INCOME"] as const).map((t) => {
              const active = type === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleTypeChange(t)}
                  className={`rounded-lg py-2 text-sm font-semibold transition-all cursor-pointer ${
                    active
                      ? t === "EXPENSE"
                        ? "bg-white text-rose-600 shadow-xs"
                        : "bg-white text-emerald-600 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {t === "EXPENSE" ? "Expense" : "Income"}
                </button>
              );
            })}
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {errorMsg}
            </div>
          )}

          {/* Amount + Currency */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Amount *
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500">
                  {CURRENCY_META[currency].symbol}
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3.5 py-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  autoFocus
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c} ({CURRENCY_META[c].symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Title / Merchant */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Title / Merchant *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === "EXPENSE"
                  ? "e.g. Swiggy, Metro Card, BigBasket"
                  : "e.g. Monthly Salary, Client Invoice"
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          {/* Category + Payment Method */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Category *
                </label>
                {onCreateCategory && (
                  <button
                    type="button"
                    onClick={() => onCreateCategory(type)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New</span>
                  </button>
                )}
              </div>
              <div className="relative">
                <select
                  value={effectiveCategoryId}
                  onChange={(e) => {
                    onClearPreferredCategory?.();
                    setCategoryId(e.target.value);
                  }}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  {filteredCategories.length === 0 ? (
                    <option value="">No {type.toLowerCase()} categories</option>
                  ) : (
                    filteredCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              {effectiveCategoryId && (
                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
                  {(() => {
                    const selected = filteredCategories.find(
                      (c) => c.id === effectiveCategoryId
                    );
                    if (!selected) return null;
                    return (
                      <>
                        <span
                          className="inline-flex h-5 w-5 items-center justify-center rounded-md"
                          style={{
                            backgroundColor: `${selected.color}20`,
                            color: selected.color,
                          }}
                        >
                          <CategoryIcon name={selected.icon} className="h-3 w-3" />
                        </span>
                        <span>{selected.name}</span>
                      </>
                    );
                  })()}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Payment Method *
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Date + Recurring */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Date *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 cursor-pointer hover:bg-slate-100/70">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <Repeat className="h-4 w-4 text-slate-500" />
              <span className="text-xs font-medium text-slate-700">
                Recurring monthly
              </span>
            </label>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Notes (optional)
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add any extra context, invoice ref, or tags..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 resize-none"
            />
          </div>

          <ReceiptCapture
            value={receiptImage}
            onChange={setReceiptImage}
            onOcrExtracted={(parsed) => {
              if (parsed.amount !== undefined) {
                setAmount(String(parsed.amount));
              }
              if (parsed.title) {
                setTitle(parsed.title);
              }
              if (parsed.date) {
                setDate(parsed.date);
              }
              if (parsed.categoryHint) {
                const match = filteredCategories.find(
                  (c) =>
                    c.name.toLowerCase() === parsed.categoryHint!.toLowerCase()
                );
                if (match) {
                  onClearPreferredCategory?.();
                  setCategoryId(match.id);
                }
              }
            }}
          />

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
              <span>{isEdit ? "Save Changes" : "Add Transaction"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
