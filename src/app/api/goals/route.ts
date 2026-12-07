import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/session";
import { getPrisma } from "@/lib/prisma";
import { createGoalSchema } from "@/lib/validation";
import { toNumber } from "@/lib/finance";

export async function GET() {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  const prisma = getPrisma();
  const goals = await prisma.savingsGoal.findMany({
    where: { userId: user.id },
    include: {
      contributions: {
        orderBy: { date: "desc" },
        take: 15,
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    goals: goals.map((g) => ({
      ...g,
      targetAmount: toNumber(g.targetAmount),
      currentAmount: toNumber(g.currentAmount),
      contributions: g.contributions.map((c) => ({
        ...c,
        amount: toNumber(c.amount),
      })),
    })),
  });
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createGoalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const prisma = getPrisma();
    const status =
      parsed.data.currentAmount >= parsed.data.targetAmount
        ? "completed"
        : "active";

    const goal = await prisma.savingsGoal.create({
      data: {
        userId: user.id,
        title: parsed.data.title,
        targetAmount: parsed.data.targetAmount,
        currentAmount: parsed.data.currentAmount,
        targetDate: parsed.data.targetDate ?? null,
        color: parsed.data.color,
        icon: parsed.data.icon,
        status,
      },
      include: { contributions: true },
    });

    if (parsed.data.currentAmount > 0) {
      await prisma.goalContribution.create({
        data: {
          goalId: goal.id,
          userId: user.id,
          amount: parsed.data.currentAmount,
          note: "Initial savings balance",
        },
      });
    }

    return NextResponse.json(
      {
        goal: {
          ...goal,
          targetAmount: toNumber(goal.targetAmount),
          currentAmount: toNumber(goal.currentAmount),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[Goals POST]", error);
    return NextResponse.json(
      { error: "Failed to create goal" },
      { status: 500 }
    );
  }
}
