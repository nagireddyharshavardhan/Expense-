import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireSessionUser } from "@/lib/auth";
import { CURRENCIES, type CurrencyCode } from "@/lib/constants";
import {
  convertMinorUnits,
  formatMonthLabel,
  fromMinorUnits,
  getMonthBounds,
  getMonthKey,
  getRecentMonths,
} from "@/lib/format";
import { prisma } from "@/lib/prisma";
import {
  parseTransactionFilterParams,
  queryFilteredTransactions,
} from "@/lib/queries";
import { monthSchema } from "@/lib/validators";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireSessionUser();
    if (auth.errorResponse) return auth.errorResponse;

    const sp = request.nextUrl.searchParams;
    const rawMonth = sp.get("month") ?? getMonthKey(new Date());
    const activeMonth = rawMonth === "ALL" ? "ALL" : monthSchema.parse(rawMonth);

    const rawCurrency = sp.get("baseCurrency") ?? "INR";
    const baseCurrency: CurrencyCode = (CURRENCIES as readonly string[]).includes(
      rawCurrency
    )
      ? (rawCurrency as CurrencyCode)
      : "INR";

    const filterParams = parseTransactionFilterParams(sp, auth.user.id);
    filterParams.month = activeMonth;
    filterParams.limit = null;

    const filteredTransactions = await queryFilteredTransactions(filterParams);

    let totalIncomeMinor = 0;
    let totalExpensesMinor = 0;
    const currenciesSeen = new Set<string>();

    const categoryTotals = new Map<
      string,
      {
        categoryId: string;
        name: string;
        color: string;
        icon: string;
        amountMinor: number;
      }
    >();

    const paymentTotals = new Map<
      string,
      { method: string; amountMinor: number; count: number }
    >();

    const dailyMap = new Map<
      string,
      { date: string; expensesMinor: number; incomeMinor: number }
    >();

    const breakdownTargetType =
      filterParams.type === "INCOME" ? "INCOME" : "EXPENSE";

    for (const tx of filteredTransactions) {
      currenciesSeen.add(tx.currency);
      const amountMinor = convertMinorUnits(tx.amount, tx.currency, baseCurrency);
      const dateKey = tx.date.toISOString().slice(0, 10);

      if (!dailyMap.has(dateKey)) {
        dailyMap.set(dateKey, { date: dateKey, expensesMinor: 0, incomeMinor: 0 });
      }
      const dayEntry = dailyMap.get(dateKey)!;

      if (tx.type === "INCOME") {
        totalIncomeMinor += amountMinor;
        dayEntry.incomeMinor += amountMinor;
      } else {
        totalExpensesMinor += amountMinor;
        dayEntry.expensesMinor += amountMinor;
      }

      if (tx.type === breakdownTargetType) {
        const existingCat = categoryTotals.get(tx.categoryId);
        if (existingCat) {
          existingCat.amountMinor += amountMinor;
        } else {
          categoryTotals.set(tx.categoryId, {
            categoryId: tx.category.id,
            name: tx.category.name,
            color: tx.category.color,
            icon: tx.category.icon,
            amountMinor,
          });
        }

        const existingPm = paymentTotals.get(tx.paymentMethod);
        if (existingPm) {
          existingPm.amountMinor += amountMinor;
          existingPm.count += 1;
        } else {
          paymentTotals.set(tx.paymentMethod, {
            method: tx.paymentMethod,
            amountMinor,
            count: 1,
          });
        }
      }
    }

    const netBalanceMinor = totalIncomeMinor - totalExpensesMinor;
    const savingsRate =
      totalIncomeMinor > 0
        ? Math.round((netBalanceMinor / totalIncomeMinor) * 1000) / 10
        : null;

    // Budget calculation for activeMonth (or sum across months if ALL)
    let budgetLimitMinor = 0;
    const categoryBudgetMap = new Map<string, number>();

    if (activeMonth !== "ALL") {
      const [monthlyBudget, expenseCategories] = await Promise.all([
        prisma.monthlyBudget.findUnique({
          where: { userId_month: { userId: auth.user.id, month: activeMonth } },
          include: { categoryBudgets: true },
        }),
        prisma.category.findMany({
          where: { userId: auth.user.id, type: "EXPENSE" },
          select: { id: true, monthlyBudget: true },
        }),
      ]);

      for (const cat of expenseCategories) {
        if (cat.monthlyBudget !== null) {
          categoryBudgetMap.set(cat.id, cat.monthlyBudget);
        }
      }
      if (monthlyBudget) {
        budgetLimitMinor = monthlyBudget.totalBudget;
        for (const cb of monthlyBudget.categoryBudgets) {
          categoryBudgetMap.set(cb.categoryId, cb.limitAmount);
        }
      } else {
        budgetLimitMinor = expenseCategories.reduce(
          (sum, c) => sum + (c.monthlyBudget ?? 0),
          0
        );
      }
    } else {
      const allBudgets = await prisma.monthlyBudget.findMany({
        where: { userId: auth.user.id },
      });
      budgetLimitMinor = allBudgets.reduce((sum, b) => sum + b.totalBudget, 0);
    }

    const convertedBudgetLimitMinor = convertMinorUnits(
      budgetLimitMinor,
      "INR",
      baseCurrency
    );
    const budgetRemainingMinor = convertedBudgetLimitMinor - totalExpensesMinor;
    const budgetUsagePercent =
      convertedBudgetLimitMinor > 0
        ? Math.round((totalExpensesMinor / convertedBudgetLimitMinor) * 1000) / 10
        : 0;
    const budgetStatus =
      convertedBudgetLimitMinor <= 0
        ? "unset"
        : budgetUsagePercent > 100
        ? "exceeded"
        : budgetUsagePercent >= 80
        ? "warning"
        : "ok";

    const breakdownDenominator =
      breakdownTargetType === "INCOME" ? totalIncomeMinor : totalExpensesMinor;

    const categoryBreakdown = Array.from(categoryTotals.values())
      .sort((a, b) => b.amountMinor - a.amountMinor)
      .map((item) => {
        const rawCatBudget = categoryBudgetMap.get(item.categoryId) ?? null;
        const convertedCatBudget =
          rawCatBudget !== null
            ? convertMinorUnits(rawCatBudget, "INR", baseCurrency)
            : null;
        return {
          categoryId: item.categoryId,
          name: item.name,
          color: item.color,
          icon: item.icon,
          amount: fromMinorUnits(item.amountMinor),
          amountMinor: item.amountMinor,
          percentage:
            breakdownDenominator > 0
              ? Math.round((item.amountMinor / breakdownDenominator) * 1000) / 10
              : 0,
          budgetLimit:
            convertedCatBudget !== null ? fromMinorUnits(convertedCatBudget) : null,
          budgetUsagePercent:
            convertedCatBudget && convertedCatBudget > 0
              ? Math.round((item.amountMinor / convertedCatBudget) * 1000) / 10
              : null,
        };
      });

    const paymentMethodBreakdown = Array.from(paymentTotals.values())
      .sort((a, b) => b.amountMinor - a.amountMinor)
      .map((item) => ({
        method: item.method,
        amount: fromMinorUnits(item.amountMinor),
        amountMinor: item.amountMinor,
        count: item.count,
        percentage:
          breakdownDenominator > 0
            ? Math.round((item.amountMinor / breakdownDenominator) * 1000) / 10
            : 0,
      }));

    // Daily trend: fill all days for single month view, or sorted active days for ALL
    let dailyTrend: Array<{
      date: string;
      label: string;
      expenses: number;
      income: number;
    }> = [];

    if (activeMonth !== "ALL") {
      const { start, end } = getMonthBounds(activeMonth);
      const cursor = new Date(start);
      while (cursor < end) {
        const key = cursor.toISOString().slice(0, 10);
        const dayObj = dailyMap.get(key);
        dailyTrend.push({
          date: key,
          label: String(cursor.getUTCDate()),
          expenses: fromMinorUnits(dayObj?.expensesMinor ?? 0),
          income: fromMinorUnits(dayObj?.incomeMinor ?? 0),
        });
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
    } else {
      dailyTrend = Array.from(dailyMap.values())
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((d) => ({
          date: d.date,
          label: d.date.slice(5),
          expenses: fromMinorUnits(d.expensesMinor),
          income: fromMinorUnits(d.incomeMinor),
        }));
    }

    // 6-month comparison trend anchored on activeMonth (or current month)
    const anchorDate =
      activeMonth !== "ALL"
        ? new Date(
            Number(activeMonth.slice(0, 4)),
            Number(activeMonth.slice(5, 7)) - 1,
            15
          )
        : new Date();
    const recentMonthKeys = getRecentMonths(6, anchorDate).reverse();
    const firstMonthStart = getMonthBounds(recentMonthKeys[0]).start;
    const lastMonthEnd = getMonthBounds(
      recentMonthKeys[recentMonthKeys.length - 1]
    ).end;

    const trendRows = await prisma.transaction.findMany({
      where: {
        userId: auth.user.id,
        date: { gte: firstMonthStart, lt: lastMonthEnd },
        ...(filterParams.type === "EXPENSE" || filterParams.type === "INCOME"
          ? { type: filterParams.type }
          : {}),
        ...(filterParams.categoryId && filterParams.categoryId !== "ALL"
          ? { categoryId: filterParams.categoryId }
          : {}),
        ...(filterParams.paymentMethod && filterParams.paymentMethod !== "ALL"
          ? { paymentMethod: filterParams.paymentMethod }
          : {}),
      },
      select: {
        type: true,
        amount: true,
        currency: true,
        date: true,
      },
    });

    const monthlyBuckets = new Map<
      string,
      { incomeMinor: number; expensesMinor: number }
    >();
    for (const mk of recentMonthKeys) {
      monthlyBuckets.set(mk, { incomeMinor: 0, expensesMinor: 0 });
    }
    for (const row of trendRows) {
      const mk = row.date.toISOString().slice(0, 7);
      const bucket = monthlyBuckets.get(mk);
      if (!bucket) continue;
      const converted = convertMinorUnits(row.amount, row.currency, baseCurrency);
      if (row.type === "INCOME") bucket.incomeMinor += converted;
      else bucket.expensesMinor += converted;
    }

    const monthlyTrend = recentMonthKeys.map((mk) => {
      const b = monthlyBuckets.get(mk)!;
      return {
        month: mk,
        label: formatMonthLabel(mk),
        income: fromMinorUnits(b.incomeMinor),
        expenses: fromMinorUnits(b.expensesMinor),
        net: fromMinorUnits(b.incomeMinor - b.expensesMinor),
      };
    });

    return NextResponse.json({
      month: activeMonth,
      baseCurrency,
      mixedCurrencies: currenciesSeen.size > 1,
      transactionCount: filteredTransactions.length,
      totalIncome: fromMinorUnits(totalIncomeMinor),
      totalIncomeMinor,
      totalExpenses: fromMinorUnits(totalExpensesMinor),
      totalExpensesMinor,
      netBalance: fromMinorUnits(netBalanceMinor),
      netBalanceMinor,
      savingsRate,
      budgetLimit: fromMinorUnits(convertedBudgetLimitMinor),
      budgetLimitMinor: convertedBudgetLimitMinor,
      budgetRemaining: fromMinorUnits(budgetRemainingMinor),
      budgetRemainingMinor,
      budgetUsagePercent,
      budgetStatus,
      breakdownType: breakdownTargetType,
      categoryBreakdown,
      paymentMethodBreakdown,
      dailyTrend,
      monthlyTrend,
    });
  } catch (error) {
    return handleApiError(error, "Failed to compute summary");
  }
}
