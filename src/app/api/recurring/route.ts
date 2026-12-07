import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/session";
import { getPrisma } from "@/lib/prisma";
import { createRecurringSchema } from "@/lib/validation";
import { processDueRecurringRules, toNumber } from "@/lib/finance";

export async function GET() {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  await processDueRecurringRules(user.id);
  const prisma = getPrisma();
  const rules = await prisma.recurringRule.findMany({
    where: { userId: user.id },
    include: { category: true },
    orderBy: [{ active: "desc" }, { nextRunDate: "asc" }],
  });

  return NextResponse.json({
    recurringRules: rules.map((r) => ({
      ...r,
      amount: toNumber(r.amount),
    })),
  });
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createRecurringSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const prisma = getPrisma();
    if (parsed.data.categoryId) {
      const cat = await prisma.category.findFirst({
        where: { id: parsed.data.categoryId, userId: user.id },
      });
      if (!cat) {
        return NextResponse.json(
          { error: "Category not found" },
          { status: 404 }
        );
      }
    }

    const rule = await prisma.recurringRule.create({
      data: {
        userId: user.id,
        categoryId: parsed.data.categoryId ?? null,
        title: parsed.data.title,
        amount: parsed.data.amount,
        type: parsed.data.type,
        frequency: parsed.data.frequency,
        paymentMethod: parsed.data.paymentMethod,
        notes: parsed.data.notes ?? null,
        isSubscription: parsed.data.isSubscription,
        nextRunDate: parsed.data.nextRunDate,
        active: parsed.data.active,
      },
      include: { category: true },
    });

    return NextResponse.json(
      {
        recurringRule: {
          ...rule,
          amount: toNumber(rule.amount),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[Recurring POST]", error);
    return NextResponse.json(
      { error: "Failed to create recurring rule" },
      { status: 500 }
    );
  }
}
