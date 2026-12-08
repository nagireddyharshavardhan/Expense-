import { NextRequest, NextResponse } from "next/server";
import {
  handleApiError,
  serializeCategory,
} from "@/lib/api-utils";
import { requireSessionUser } from "@/lib/auth";
import { toMinorUnits } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { categoryCreateSchema } from "@/lib/validators";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireSessionUser();
    if (auth.errorResponse) return auth.errorResponse;

    const typeParam = request.nextUrl.searchParams.get("type");
    const where =
      typeParam === "EXPENSE" || typeParam === "INCOME"
        ? { userId: auth.user.id, type: typeParam as "EXPENSE" | "INCOME" }
        : { userId: auth.user.id };

    const categories = await prisma.category.findMany({
      where,
      include: {
        _count: {
          select: { transactions: true },
        },
      },
      orderBy: [{ type: "asc" }, { name: "asc" }],
    });

    return NextResponse.json({
      categories: categories.map(serializeCategory),
    });
  } catch (error) {
    return handleApiError(error, "Failed to fetch categories");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireSessionUser();
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const parsed = categoryCreateSchema.parse(body);

    const created = await prisma.category.create({
      data: {
        userId: auth.user.id,
        name: parsed.name,
        type: parsed.type,
        color: parsed.color,
        icon: parsed.icon,
        monthlyBudget:
          parsed.type === "EXPENSE" &&
          parsed.monthlyBudget !== null &&
          parsed.monthlyBudget !== undefined
            ? toMinorUnits(parsed.monthlyBudget)
            : null,
      },
      include: {
        _count: {
          select: { transactions: true },
        },
      },
    });

    return NextResponse.json(
      { category: serializeCategory(created) },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to create category");
  }
}
