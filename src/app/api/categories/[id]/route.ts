import { NextRequest, NextResponse } from "next/server";
import {
  handleApiError,
  jsonError,
  serializeCategory,
} from "@/lib/api-utils";
import { requireSessionUser } from "@/lib/auth";
import { toMinorUnits } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { categoryUpdateSchema } from "@/lib/validators";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireSessionUser();
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const existing = await prisma.category.findFirst({
      where: { id, userId: auth.user.id },
      include: { _count: { select: { transactions: true } } },
    });
    if (!existing) {
      return jsonError("Category not found", 404);
    }

    const body = await request.json();
    const parsed = categoryUpdateSchema.parse(body);

    if (
      parsed.type !== undefined &&
      parsed.type !== existing.type &&
      existing._count.transactions > 0
    ) {
      return jsonError(
        "Cannot change category type while transactions are assigned to it",
        409
      );
    }

    const nextType = parsed.type ?? existing.type;
    const nextMonthlyBudget =
      nextType === "INCOME"
        ? null
        : parsed.monthlyBudget !== undefined
        ? parsed.monthlyBudget === null
          ? null
          : toMinorUnits(parsed.monthlyBudget)
        : existing.monthlyBudget;

    const updated = await prisma.category.update({
      where: { id },
      data: {
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.type !== undefined ? { type: parsed.type } : {}),
        ...(parsed.color !== undefined ? { color: parsed.color } : {}),
        ...(parsed.icon !== undefined ? { icon: parsed.icon } : {}),
        monthlyBudget: nextMonthlyBudget,
      },
      include: {
        _count: {
          select: { transactions: true },
        },
      },
    });

    return NextResponse.json({
      category: serializeCategory(updated),
    });
  } catch (error) {
    return handleApiError(error, "Failed to update category");
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireSessionUser();
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const existing = await prisma.category.findFirst({
      where: { id, userId: auth.user.id },
      include: { _count: { select: { transactions: true } } },
    });

    if (!existing) {
      return jsonError("Category not found", 404);
    }

    if (existing._count.transactions > 0) {
      return jsonError(
        `Cannot delete "${existing.name}" because ${existing._count.transactions} transaction(s) still reference it. Reassign or delete those transactions first.`,
        409
      );
    }

    await prisma.category.delete({ where: { id } });
    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    return handleApiError(error, "Failed to delete category");
  }
}
