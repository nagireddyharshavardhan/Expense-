import { NextRequest, NextResponse } from "next/server";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { requireSessionUser } from "@/lib/auth";
import type { CurrencyCode } from "@/lib/constants";
import {
  convertMinorUnits,
  fromMinorUnits,
  getMonthBounds,
  getMonthKey,
  toMinorUnits,
} from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { budgetUpsertSchema, monthSchema } from "@/lib/validators";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireSessionUser();
    if (auth.errorResponse) return auth.errorResponse;

    const monthParam =
      request.nextUrl.searchParams.get("month") ?? getMonthKey(new Date());
    const month = monthSchema.parse(monthParam);
    const baseCurrency = (request.nextUrl.searchParams.get("baseCurrency") ??
      "INR") as CurrencyCode;

    const { start, end } = getMonthBounds(month);

    const [monthlyBudget, expenseCategories, monthExpenses] = await Promise.all([
      prisma.monthlyBudget.findUnique({
        where: { userId_month: { userId: auth.user.id, month } },
        include: { categoryBudgets: true },
      }),
      prisma.category.findMany({
        where: { userId: auth.user.id, type: "EXPENSE" },
        orderBy: { name: "asc" },
      }),
      prisma.transaction.findMany({
        where: {
          userId: auth.user.id,
          type: "EXPENSE",
          date: { gte: start, lt: end },
        },
        select: {
          categoryId: true,
          amount: true,
          currency: true,
        },
      }),
    ]);

    const spentByCategory = new Map<string, number>();
    let totalSpentMinor = 0;
    for (const tx of monthExpenses) {
      const normalized = convertMinorUnits(tx.amount, tx.currency, baseCurrency);
      spentByCategory.set(
        tx.categoryId,
        (spentByCategory.get(tx.categoryId) ?? 0) + normalized
      );
      totalSpentMinor += normalized;
    }

    const overrideMap = new Map<string, number>();
    if (monthlyBudget) {
      for (const cb of monthlyBudget.categoryBudgets) {
        overrideMap.set(cb.categoryId, cb.limitAmount);
      }
    }

    const categories = expenseCategories.map((cat) => {
      const limitMinor = overrideMap.has(cat.id)
        ? overrideMap.get(cat.id)!
        : cat.monthlyBudget ?? 0;
      const spentMinor = spentByCategory.get(cat.id) ?? 0;
      const usagePercent =
        limitMinor > 0 ? Math.round((spentMinor / limitMinor) * 1000) / 10 : 0;
      const status =
        limitMinor <= 0
          ? "unset"
          : usagePercent > 100
          ? "exceeded"
          : usagePercent >= 80
          ? "warning"
          : "ok";

      return {
        categoryId: cat.id,
        name: cat.name,
        color: cat.color,
        icon: cat.icon,
        limitAmount: fromMinorUnits(limitMinor),
        limitAmountMinor: limitMinor,
        spent: fromMinorUnits(spentMinor),
        spentMinor,
        remaining: fromMinorUnits(limitMinor - spentMinor),
        usagePercent,
        status,
      };
    });

    const fallbackTotalMinor = categories.reduce(
      (sum, c) => sum + c.limitAmountMinor,
      0
    );
    const totalBudgetMinor = monthlyBudget
      ? monthlyBudget.totalBudget
      : fallbackTotalMinor;

    const usagePercent =
      totalBudgetMinor > 0
        ? Math.round((totalSpentMinor / totalBudgetMinor) * 1000) / 10
        : 0;

    return NextResponse.json({
      month,
      isConfigured: Boolean(monthlyBudget),
      totalBudget: fromMinorUnits(totalBudgetMinor),
      totalBudgetMinor,
      totalSpent: fromMinorUnits(totalSpentMinor),
      totalSpentMinor,
      remaining: fromMinorUnits(totalBudgetMinor - totalSpentMinor),
      usagePercent,
      status:
        totalBudgetMinor <= 0
          ? "unset"
          : usagePercent > 100
          ? "exceeded"
          : usagePercent >= 80
          ? "warning"
          : "ok",
      categories,
    });
  } catch (error) {
    return handleApiError(error, "Failed to fetch budgets");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireSessionUser();
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const parsed = budgetUpsertSchema.parse(body);

    const categoryIds = parsed.categoryBudgets.map((c) => c.categoryId);
    if (categoryIds.length > 0) {
      const validCats = await prisma.category.findMany({
        where: { userId: auth.user.id, id: { in: categoryIds }, type: "EXPENSE" },
        select: { id: true },
      });
      const validSet = new Set(validCats.map((c) => c.id));
      const invalid = categoryIds.filter((id) => !validSet.has(id));
      if (invalid.length > 0) {
        return jsonError(
          "One or more categoryIds do not belong to valid EXPENSE categories",
          400
        );
      }
    }

    const totalBudgetMinor = toMinorUnits(parsed.totalBudget);

    await prisma.$transaction(
      async (tx) => {
        const budget = await tx.monthlyBudget.upsert({
          where: { userId_month: { userId: auth.user.id, month: parsed.month } },
          update: { totalBudget: totalBudgetMinor },
          create: {
            userId: auth.user.id,
            month: parsed.month,
            totalBudget: totalBudgetMinor,
          },
        });

        for (const item of parsed.categoryBudgets) {
          const limitMinor = toMinorUnits(item.limitAmount);
          await tx.categoryBudget.upsert({
            where: {
              monthlyBudgetId_categoryId: {
                monthlyBudgetId: budget.id,
                categoryId: item.categoryId,
              },
            },
            update: { limitAmount: limitMinor },
            create: {
              monthlyBudgetId: budget.id,
              categoryId: item.categoryId,
              limitAmount: limitMinor,
            },
          });
        }
      },
      { timeout: 30000, maxWait: 10000 }
    );

    // Return fresh computed budget state by delegating to GET logic
    const nextUrl = new URL(request.url);
    nextUrl.searchParams.set("month", parsed.month);
    const refreshedReq = new NextRequest(nextUrl);
    return GET(refreshedReq);
  } catch (error) {
    return handleApiError(error, "Failed to update budgets");
  }
}
