import { NextRequest, NextResponse } from "next/server";
import {
  handleApiError,
  jsonError,
  serializeTransaction,
} from "@/lib/api-utils";
import { requireSessionUser } from "@/lib/auth";
import { toMinorUnits } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import {
  parseTransactionFilterParams,
  queryFilteredTransactions,
} from "@/lib/queries";
import { transactionCreateSchema } from "@/lib/validators";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireSessionUser();
    if (auth.errorResponse) return auth.errorResponse;

    const params = parseTransactionFilterParams(
      request.nextUrl.searchParams,
      auth.user.id
    );
    const transactions = await queryFilteredTransactions(params);

    return NextResponse.json({
      transactions: transactions.map(serializeTransaction),
      count: transactions.length,
    });
  } catch (error) {
    return handleApiError(error, "Failed to fetch transactions");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireSessionUser();
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const parsed = transactionCreateSchema.parse(body);

    const category = await prisma.category.findFirst({
      where: { id: parsed.categoryId, userId: auth.user.id },
    });
    if (!category) {
      return jsonError("Selected category does not exist", 404);
    }
    if (category.type !== parsed.type) {
      return jsonError(
        `Category "${category.name}" is a ${category.type} category and cannot be used for ${parsed.type}`,
        400
      );
    }

    const created = await prisma.transaction.create({
      data: {
        userId: auth.user.id,
        type: parsed.type,
        amount: toMinorUnits(parsed.amount),
        currency: parsed.currency,
        categoryId: parsed.categoryId,
        paymentMethod: parsed.paymentMethod,
        title: parsed.title,
        notes: parsed.notes || null,
        receiptImage: parsed.receiptImage || null,
        date: new Date(parsed.date),
        isRecurring: parsed.isRecurring ?? false,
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

    return NextResponse.json(
      { transaction: serializeTransaction(created) },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to create transaction");
  }
}
