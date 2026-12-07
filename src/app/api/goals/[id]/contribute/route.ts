import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/session";
import { getPrisma } from "@/lib/prisma";
import { contributeGoalSchema } from "@/lib/validation";
import { toNumber } from "@/lib/finance";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const prisma = getPrisma();
  const existing = await prisma.savingsGoal.findFirst({
    where: { id, userId: user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Goal not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = contributeGoalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const nextAmount = toNumber(existing.currentAmount) + parsed.data.amount;
  const targetAmount = toNumber(existing.targetAmount);
  const status = nextAmount >= targetAmount ? "completed" : "active";

  const [contribution, goal] = await prisma.$transaction([
    prisma.goalContribution.create({
      data: {
        goalId: existing.id,
        userId: user.id,
        amount: parsed.data.amount,
        note: parsed.data.note ?? null,
        date: parsed.data.date ?? new Date(),
      },
    }),
    prisma.savingsGoal.update({
      where: { id: existing.id },
      data: {
        currentAmount: nextAmount,
        status,
      },
      include: {
        contributions: { orderBy: { date: "desc" }, take: 15 },
      },
    }),
  ]);

  return NextResponse.json(
    {
      contribution: {
        ...contribution,
        amount: toNumber(contribution.amount),
      },
      goal: {
        ...goal,
        targetAmount: toNumber(goal.targetAmount),
        currentAmount: toNumber(goal.currentAmount),
        contributions: goal.contributions.map((c) => ({
          ...c,
          amount: toNumber(c.amount),
        })),
      },
    },
    { status: 201 }
  );
}
