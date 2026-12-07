import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/session";
import { getPrisma } from "@/lib/prisma";
import { updateRecurringSchema } from "@/lib/validation";
import { toNumber } from "@/lib/finance";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const prisma = getPrisma();
  const existing = await prisma.recurringRule.findFirst({
    where: { id, userId: user.id },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Recurring rule not found" },
      { status: 404 }
    );
  }

  const body = await request.json();
  const parsed = updateRecurringSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const updated = await prisma.recurringRule.update({
    where: { id: existing.id },
    data: parsed.data,
    include: { category: true },
  });

  return NextResponse.json({
    recurringRule: {
      ...updated,
      amount: toNumber(updated.amount),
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
  const existing = await prisma.recurringRule.findFirst({
    where: { id, userId: user.id },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Recurring rule not found" },
      { status: 404 }
    );
  }

  await prisma.recurringRule.delete({ where: { id: existing.id } });
  return NextResponse.json({ success: true });
}
