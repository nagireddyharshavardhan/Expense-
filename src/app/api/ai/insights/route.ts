import { NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { requireApiUser } from "@/lib/session";
import { getPrisma } from "@/lib/prisma";
import { getWeekKey, formatCurrency } from "@/lib/format";
import { buildSanitizedFinancialContext } from "@/lib/ai/context";
import { getGeminiModel } from "@/lib/ai/model";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";

const insightsSchema = z.object({
  summary: z.string().min(10).max(500),
  tips: z.array(z.string().min(5).max(240)).min(2).max(4),
});

async function computeWeeklyInsights(userId: string, currency: string) {
  const ctx = await buildSanitizedFinancialContext(userId, currency);
  const model = getGeminiModel();

  if (model && ctx.recentTransactions.length > 0) {
    try {
      const { output } = await generateText({
        model,
        output: Output.object({ schema: insightsSchema }),
        prompt: `Analyze this user's sanitized financial summary and write a concise 1-2 sentence weekly summary plus 3 actionable money-saving or budgeting tips in ${currency}. Keep it practical and grounded in the numbers.\n\n${JSON.stringify(ctx)}`,
      });
      if (output) return output;
    } catch (err) {
      console.warn("[AI Insights] Live model fallback triggered:", err);
    }
  }

  const fmt = (n: number) => formatCurrency(n, currency);
  if (ctx.recentTransactions.length === 0) {
    return {
      summary:
        "No transactions logged this week yet. Add expenses, scan a bill, or connect a sandbox bank to unlock tailored weekly insights.",
      tips: [
        "Set monthly category budgets on your top 3 recurring expense categories.",
        "Create a target savings goal so Expense++ can calculate your ideal monthly saving pace.",
        "Use Scan Bill to digitize paper receipts with automatic category detection.",
      ],
    };
  }

  const topCat = ctx.topCategories[0];
  const alertBudget = ctx.budgets.find((b) => b.percentage >= 80);
  const tips: string[] = [];

  if (alertBudget) {
    tips.push(
      `${alertBudget.category} is at ${alertBudget.percentage}% of its ${fmt(alertBudget.limit)} monthly budget.`
    );
  }
  if (topCat) {
    tips.push(
      `Your top spending category this month is ${topCat.name} at ${fmt(topCat.currentAmount)}.`
    );
  }
  if (ctx.goals[0]?.suggestedMonthlySaving) {
    tips.push(
      `Save ${fmt(ctx.goals[0].suggestedMonthlySaving)}/month to stay on track for "${ctx.goals[0].title}".`
    );
  }
  if (tips.length < 2) {
    tips.push(
      `Your current savings rate is ${ctx.savingsRatePercent}% (${fmt(Math.max(0, ctx.currentMonthIncome - ctx.currentMonthExpense))} monthly surplus).`
    );
  }

  return {
    summary: `You've spent ${fmt(ctx.currentMonthExpense)} against ${fmt(ctx.currentMonthIncome)} income in ${ctx.currentMonth} (${ctx.savingsRatePercent}% savings rate).`,
    tips: tips.slice(0, 3),
  };
}

export async function GET() {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  const prisma = getPrisma();
  const weekKey = getWeekKey(new Date());
  const existing = await prisma.aiInsight.findUnique({
    where: {
      userId_weekKey: { userId: user.id, weekKey },
    },
  });

  if (existing) {
    return NextResponse.json({ insight: existing });
  }

  const generated = await computeWeeklyInsights(user.id, user.currency);
  const created = await prisma.aiInsight.create({
    data: {
      userId: user.id,
      weekKey,
      summary: generated.summary,
      tips: generated.tips,
    },
  });

  return NextResponse.json({ insight: created });
}

export async function POST() {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  const rl = await checkRateLimit({
    key: `ai-insights:${user.id}`,
    limit: 10,
    windowSeconds: 60,
  });
  if (!rl.allowed) return rateLimitExceededResponse(rl, 10);

  const prisma = getPrisma();
  const weekKey = getWeekKey(new Date());
  const generated = await computeWeeklyInsights(user.id, user.currency);

  const updated = await prisma.aiInsight.upsert({
    where: { userId_weekKey: { userId: user.id, weekKey } },
    create: {
      userId: user.id,
      weekKey,
      summary: generated.summary,
      tips: generated.tips,
    },
    update: {
      summary: generated.summary,
      tips: generated.tips,
    },
  });

  return NextResponse.json({ insight: updated });
}
