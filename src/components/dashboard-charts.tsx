"use client";

import React, { useState, useSyncExternalStore } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CurrencyCode } from "@/lib/constants";
import { formatMinorCurrency, toMinorUnits } from "@/lib/format";
import type { SummaryDTO } from "@/lib/types";
import { CategoryIcon } from "./category-icon";

interface DashboardChartsProps {
  summary: SummaryDTO | null;
  loading: boolean;
  currency: CurrencyCode;
}

const emptySubscribe = () => () => {};

export function DashboardCharts({
  summary,
  loading,
  currency,
}: DashboardChartsProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [trendMode, setTrendMode] = useState<"daily" | "monthly">("daily");

  if (loading || !summary) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-2 h-80 rounded-2xl border border-slate-200/80 bg-white p-5 animate-pulse">
          <div className="h-4 w-40 rounded bg-slate-200 mb-6" />
          <div className="mx-auto h-44 w-44 rounded-full bg-slate-100" />
        </div>
        <div className="lg:col-span-3 h-80 rounded-2xl border border-slate-200/80 bg-white p-5 animate-pulse">
          <div className="h-4 w-48 rounded bg-slate-200 mb-6" />
          <div className="h-52 w-full rounded-xl bg-slate-100" />
        </div>
      </div>
    );
  }

  const formatMajor = (val: number) =>
    formatMinorCurrency(toMinorUnits(val), currency, { compact: true });

  const hasCategoryData = summary.categoryBreakdown.length > 0;
  const hasDailyData = summary.dailyTrend.some(
    (d) => d.expenses > 0 || d.income > 0
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
      {/* Category Donut Breakdown */}
      <div className="lg:col-span-2 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {summary.breakdownType === "INCOME"
                ? "Income Sources"
                : "Spending by Category"}
            </h3>
            <p className="text-xs text-slate-500">
              {summary.categoryBreakdown.length} active{" "}
              {summary.categoryBreakdown.length === 1 ? "category" : "categories"}
            </p>
          </div>
        </div>

        {!hasCategoryData ? (
          <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm font-medium text-slate-500">
              No category activity for current filters
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Add a transaction or adjust filters to see the breakdown.
            </p>
          </div>
        ) : (
          <div className="flex-1 flex flex-col gap-4">
            <div className="h-48 w-full">
              {mounted && (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.categoryBreakdown}
                      dataKey="amount"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={2.5}
                      stroke="none"
                    >
                      {summary.categoryBreakdown.map((entry) => (
                        <Cell key={entry.categoryId} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => [
                        formatMajor(Number(value ?? 0)),
                        "Amount",
                      ]}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #e2e8f0",
                        fontSize: "12px",
                        boxShadow: "0 10px 25px -5px rgba(15,23,42,0.1)",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
              {summary.categoryBreakdown.slice(0, 6).map((item) => (
                <div
                  key={item.categoryId}
                  className="flex items-center justify-between text-xs gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
                      style={{
                        backgroundColor: `${item.color}1f`,
                        color: item.color,
                      }}
                    >
                      <CategoryIcon name={item.icon} className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate font-medium text-slate-700">
                      {item.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="font-semibold text-slate-900">
                      {formatMinorCurrency(item.amountMinor, currency)}
                    </span>
                    <span className="w-11 text-right text-slate-400">
                      {item.percentage}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Spending Over Time Chart */}
      <div className="lg:col-span-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {trendMode === "daily"
                ? "Daily Cash Flow"
                : "6-Month Income vs Expenses"}
            </h3>
            <p className="text-xs text-slate-500">
              {trendMode === "daily"
                ? "Day-by-day spending and income activity"
                : "Monthly comparison across the last 6 months"}
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTrendMode("daily")}
              className={`rounded-lg px-3 py-1 transition-all cursor-pointer ${
                trendMode === "daily"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Daily
            </button>
            <button
              type="button"
              onClick={() => setTrendMode("monthly")}
              className={`rounded-lg px-3 py-1 transition-all cursor-pointer ${
                trendMode === "monthly"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              6-Month
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-64 w-full">
          {trendMode === "daily" && !hasDailyData ? (
            <div className="h-64 flex flex-col items-center justify-center text-center">
              <p className="text-sm font-medium text-slate-500">
                No cash-flow points for this period
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Switch to 6-Month view or record a transaction.
              </p>
            </div>
          ) : (
            mounted && (
              <ResponsiveContainer width="100%" height={260}>
                {trendMode === "daily" ? (
                  <AreaChart
                    data={summary.dailyTrend}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="incGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#f1f5f9"
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={16}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => formatMajor(Number(v))}
                      width={60}
                    />
                    <Tooltip
                      formatter={(value, name) => [
                        formatMajor(Number(value ?? 0)),
                        name === "expenses" ? "Expenses" : "Income",
                      ]}
                      labelFormatter={(label) => `Day ${label}`}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #e2e8f0",
                        fontSize: "12px",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="expenses"
                      stroke="#f43f5e"
                      strokeWidth={2}
                      fill="url(#expGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="income"
                      stroke="#10b981"
                      strokeWidth={2}
                      fill="url(#incGrad)"
                    />
                  </AreaChart>
                ) : (
                  <BarChart
                    data={summary.monthlyTrend}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#f1f5f9"
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => formatMajor(Number(v))}
                      width={60}
                    />
                    <Tooltip
                      formatter={(value, name) => [
                        formatMajor(Number(value ?? 0)),
                        name === "income" ? "Income" : "Expenses",
                      ]}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #e2e8f0",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="income"
                      fill="#10b981"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={32}
                    />
                    <Bar
                      dataKey="expenses"
                      fill="#f43f5e"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={32}
                    />
                  </BarChart>
                )}
              </ResponsiveContainer>
            )
          )}
        </div>
      </div>
    </div>
  );
}
