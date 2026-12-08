import { NextRequest, NextResponse } from "next/server";
import {
  handleApiError,
  jsonError,
  serializeTransaction,
} from "@/lib/api-utils";
import { requireSessionUser } from "@/lib/auth";
import { toMinorUnits } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { transactionUpdateSchema } from "@/lib/validators";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireSessionUser();
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const transaction = await prisma.transaction.findFirst({
      where: { id, userId: auth.user.id },
      include: {
        category: {
          select: {
            id: true,
            name: true,
            type: true,
            color: true,
            icon: true,
          },
        },
      },
    });

    if (!transaction) {
      return jsonError("Transaction not found", 404);
    }

    return NextResponse.json({
      transaction: serializeTransaction(transaction),
    });
  } catch (error) {
    return handleApiError(error, "Failed to fetch transaction");
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireSessionUser();
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const existing = await prisma.transaction.findFirst({
      where: { id, userId: auth.user.id },
    });
    if (!existing) {
      return jsonError("Transaction not found", 404);
    }

    const body = await request.json();
    const parsed = transactionUpdateSchema.parse(body);

    const nextType = parsed.type ?? existing.type;
    const nextCategoryId = parsed.categoryId ?? existing.categoryId;

    const category = await prisma.category.findFirst({
      where: { id: nextCategoryId, userId: auth.user.id },
    });
    if (!category) {
      return jsonError("Selected category does not exist", 404);
    }
    if (category.type !== nextType) {
      return jsonError(
        `Category "${category.name}" is a ${category.type} category and cannot be used for ${nextType}`,
        400
      );
    }

    const updated = await prisma.transaction.update({
      where: { id },
      data: {
        ...(parsed.type !== undefined ? { type: parsed.type } : {}),
        ...(parsed.amount !== undefined
          ? { amount: toMinorUnits(parsed.amount) }
          : {}),
        ...(parsed.currency !== undefined ? { currency: parsed.currency } : {}),
        ...(parsed.categoryId !== undefined
          ? { categoryId: parsed.categoryId }
          : {}),
        ...(parsed.paymentMethod !== undefined
          ? { paymentMethod: parsed.paymentMethod }
          : {}),
        ...(parsed.title !== undefined ? { title: parsed.title } : {}),
        ...(parsed.notes !== undefined ? { notes: parsed.notes || null } : {}),
        ...(parsed.receiptImage !== undefined
          ? { receiptImage: parsed.receiptImage || null }
          : {}),
        ...(parsed.date !== undefined ? { date: new Date(parsed.date) } : {}),
        ...(parsed.isRecurring !== undefined
          ? { isRecurring: parsed.isRecurring }
          : {}),
      },
      include: {
        category: {
          select: {
            id: true,
            name: true,
            type: true,
            color: true,
            icon: true,
          },
        },
      },
    });

    return NextResponse.json({
      transaction: serializeTransaction(updated),
    });
  } catch (error) {
    return handleApiError(error, "Failed to update transaction");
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
    const existing = await prisma.transaction.findFirst({
      where: { id, userId: auth.user.id },
    });
    if (!existing) {
      return jsonError("Transaction not found", 404);
    }

    await prisma.transaction.delete({ where: { id } });
    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    return handleApiError(error, "Failed to delete transaction");
  }
}
