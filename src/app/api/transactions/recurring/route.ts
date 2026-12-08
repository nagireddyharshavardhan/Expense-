import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { requireSessionUser } from "@/lib/auth";
import { getMonthBounds, getMonthKey } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { monthSchema } from "@/lib/validators";

const recurringSyncSchema = z.object({
  month: monthSchema.optional(),
});

export async function POST(request: NextRequest) {
  try {
    const auth = await requireSessionUser();
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json().catch(() => ({}));
    const parsed = recurringSyncSchema.parse(body);
    const targetMonth = parsed.month ?? getMonthKey(new Date());
    const { start, end } = getMonthBounds(targetMonth);

    const [previousRecurring, existingInMonth] = await Promise.all([
      prisma.transaction.findMany({
        where: {
          userId: auth.user.id,
          isRecurring: true,
          date: { lt: start },
        },
        orderBy: { date: "desc" },
      }),
      prisma.transaction.findMany({
        where: {
          userId: auth.user.id,
          date: { gte: start, lt: end },
        },
        select: { title: true, type: true, categoryId: true },
      }),
    ]);

    const existingKeys = new Set(
      existingInMonth.map(
        (t) => `${t.type}:${t.categoryId}:${t.title.trim().toLowerCase()}`
      )
    );

    const seenTemplates = new Set<string>();
    const toCreate: Array<{
      userId: string;
      type: "EXPENSE" | "INCOME";
      amount: number;
      currency: string;
      categoryId: string;
      paymentMethod: string;
      title: string;
      notes: string | null;
      date: Date;
      isRecurring: boolean;
    }> = [];

    const targetYear = Number(targetMonth.slice(0, 4));
    const targetMonthIdx = Number(targetMonth.slice(5, 7)) - 1;
    const maxDay = new Date(Date.UTC(targetYear, targetMonthIdx + 1, 0)).getUTCDate();

    for (const tx of previousRecurring) {
      const key = `${tx.type}:${tx.categoryId}:${tx.title.trim().toLowerCase()}`;
      if (seenTemplates.has(key) || existingKeys.has(key)) continue;
      seenTemplates.add(key);

      const safeDay = Math.min(tx.date.getUTCDate(), maxDay);
      toCreate.push({
        userId: auth.user.id,
        type: tx.type,
        amount: tx.amount,
        currency: tx.currency,
        categoryId: tx.categoryId,
        paymentMethod: tx.paymentMethod,
        title: tx.title,
        notes: tx.notes,
        date: new Date(Date.UTC(targetYear, targetMonthIdx, safeDay, 12, 0, 0)),
        isRecurring: true,
      });
    }

    if (toCreate.length > 0) {
      await prisma.transaction.createMany({ data: toCreate });
    }

    return NextResponse.json({
      ok: true,
      month: targetMonth,
      createdCount: toCreate.length,
    });
  } catch (error) {
    return handleApiError(error, "Failed to sync recurring transactions");
  }
}
