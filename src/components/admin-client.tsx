"use client";

import React, { useEffect, useState } from "react";
import { Shield } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/badge";
import type { AuthenticatedUser } from "@/lib/session";

interface AdminStats {
  totalUsers: number;
  verifiedUsers: number;
  totalTransactions: number;
  totalBudgets: number;
  totalGoals: number;
  connectedBanks: number;
  totalChatMessages: number;
  totalAiInsights: number;
}

export function AdminClient({ user }: { user: AuthenticatedUser }) {
  const [stats, setStats] = useState<AdminStats | null>(null);

  useEffect(() => {
    fetch("/api/admin/stats")
      .then((r) => r.json())
      .then((d) => setStats(d.stats || null))
      .catch(() => {});
  }, []);

  const cards = stats
    ? [
        { label: "Total Users", value: stats.totalUsers },
        { label: "Verified Users", value: stats.verifiedUsers },
        { label: "Total Transactions", value: stats.totalTransactions },
        { label: "Active Budgets", value: stats.totalBudgets },
        { label: "Savings Goals", value: stats.totalGoals },
        { label: "Connected Banks", value: stats.connectedBanks },
        { label: "AI Chat Messages", value: stats.totalChatMessages },
        { label: "Weekly AI Insights", value: stats.totalAiInsights },
      ]
    : [];

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Shield className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Platform Admin Statistics
            </h1>
            <p className="text-sm text-muted-foreground">
              App-level aggregate telemetry only — personal user transactions are never exposed
            </p>
          </div>
        </div>

        {!stats ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((c) => (
              <Card key={c.label}>
                <CardContent className="p-5">
                  <p className="text-xs text-muted-foreground">{c.label}</p>
                  <p className="text-2xl font-bold font-mono tabular-nums mt-1">
                    {c.value}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
