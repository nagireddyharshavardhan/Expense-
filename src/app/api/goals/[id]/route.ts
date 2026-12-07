import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/session";
import { getPrisma } from "@/lib/prisma";
import { updateGoalSchema } from "@/lib/validation";
import { toNumber } from "@/lib/finance";

export async function PATCH(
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
  const parsed = updateGoalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const nextTarget = parsed.data.targetAmount ?? toNumber(existing.targetAmount);
  const nextCurrent = parsed.data.currentAmount ?? toNumber(existing.currentAmount);
  const status =
    parsed.data.status ?? (nextCurrent >= nextTarget ? "completed" : "active");

  const updated = await prisma.savingsGoal.update({
    where: { id: existing.id },
    data: {
      ...parsed.data,
      status,
    },
    include: {
      contributions: { orderBy: { date: "desc" }, take: 15 },
    },
  });

  return NextResponse.json({
    goal: {
      ...updated,
      targetAmount: toNumber(updated.targetAmount),
      currentAmount: toNumber(updated.currentAmount),
      contributions: updated.contributions.map((c) => ({
        ...c,
        amount: toNumber(c.amount),
      })),
    },
  });
}

export async function DELETE(
  _request: NextRequest,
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

  await prisma.savingsGoal.delete({ where: { id: existing.id } });
  return NextResponse.json({ success: true });
}
