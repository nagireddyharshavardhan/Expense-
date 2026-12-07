"use client";

import React, { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { CURRENCY_CONFIG } from "@/lib/format";
import type { CategoryOption } from "@/components/transaction-modal";

export function OnboardingModal({
  open,
  categories,
  initialCurrency,
  initialDateFormat,
  onCompleted,
}: {
  open: boolean;
  categories: CategoryOption[];
  initialCurrency: string;
  initialDateFormat: string;
  onCompleted: () => void;
}) {
  const [currency, setCurrency] = useState(initialCurrency || "INR");
  const [dateFormat, setDateFormat] = useState(initialDateFormat || "DD/MM/YYYY");
  const [budgetCatId, setBudgetCatId] = useState("");
  const [budgetLimit, setBudgetLimit] = useState("5000");
  const [goalTitle, setGoalTitle] = useState("Emergency Fund");
  const [goalTarget, setGoalTarget] = useState("50000");
  const [saving, setSaving] = useState(false);

  const expenseCategories = categories.filter((c) => c.type === "expense");

  async function handleComplete(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currency, dateFormat, onboarded: true }),
      });

      const chosenCat = budgetCatId || expenseCategories[0]?.id;
      if (chosenCat && Number(budgetLimit) > 0) {
        await fetch("/api/budgets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            categoryId: chosenCat,
            limitAmount: Number(budgetLimit),
          }),
        });
      }

      if (goalTitle.trim() && Number(goalTarget) > 0) {
        await fetch("/api/goals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: goalTitle.trim(),
            targetAmount: Number(goalTarget),
          }),
        });
      }

      toast.success("Preferences saved! Welcome to Expense++.");
      onCompleted();
    } catch {
      toast.error("Could not save onboarding settings");
    } finally {
      setSaving(false);
    }
  }

  async function skipOnboarding() {
    setSaving(true);
    try {
      await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ onboarded: true }),
      });
      onCompleted();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={skipOnboarding}
      title="Welcome to Expense++"
      description="Personalize your currency, date format, and optional starter budget & savings goal."
    >
      <form onSubmit={handleComplete} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ob-currency">Preferred Currency</Label>
            <Select
              id="ob-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              {Object.entries(CURRENCY_CONFIG).map(([code, cfg]) => (
                <option key={code} value={code}>
                  {cfg.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ob-date">Date Format</Label>
            <Select
              id="ob-date"
              value={dateFormat}
              onChange={(e) => setDateFormat(e.target.value)}
            >
              <option value="DD/MM/YYYY">DD/MM/YYYY</option>
              <option value="MM/DD/YYYY">MM/DD/YYYY</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            </Select>
          </div>
        </div>

        <div className="rounded-xl border border-border p-3.5 space-y-3 bg-muted/30">
          <p className="text-xs font-semibold flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-primary" /> Starter Monthly Budget (optional)
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Select
              value={budgetCatId || expenseCategories[0]?.id || ""}
              onChange={(e) => setBudgetCatId(e.target.value)}
            >
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Input
              type="number"
              min="0"
              placeholder="Monthly limit"
              value={budgetLimit}
              onChange={(e) => setBudgetLimit(e.target.value)}
            />
          </div>
        </div>

        <div className="rounded-xl border border-border p-3.5 space-y-3 bg-muted/30">
          <p className="text-xs font-semibold">First Savings Goal (optional)</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              placeholder="Goal title"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
            />
            <Input
              type="number"
              min="0"
              placeholder="Target amount"
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-between gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={skipOnboarding} disabled={saving}>
            Skip for now
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Finish Setup
          </Button>
        </div>
      </form>
    </Modal>
  );
}
