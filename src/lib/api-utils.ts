import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { fromMinorUnits } from "./format";

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    {
      error: message,
      ...(details !== undefined ? { details } : {}),
    },
    { status }
  );
}

export function handleApiError(error: unknown, fallbackMessage = "Internal server error") {
  if (error instanceof ZodError) {
    return jsonError("Validation failed", 400, {
      issues: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return jsonError("A record with this value already exists", 409);
    }
    if (error.code === "P2025") {
      return jsonError("Record not found", 404);
    }
    if (error.code === "P2003") {
      return jsonError("Referenced record does not exist or is in use", 409);
    }
  }

  console.error(fallbackMessage, error);
  return jsonError(fallbackMessage, 500);
}

export interface SerializedCategory {
  id: string;
  name: string;
  type: "EXPENSE" | "INCOME";
  color: string;
  icon: string;
  monthlyBudget: number | null;
  monthlyBudgetMinor: number | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    transactions: number;
  };
}

export interface SerializedTransaction {
  id: string;
  type: "EXPENSE" | "INCOME";
  amount: number;
  amountMinor: number;
  currency: string;
  categoryId: string;
  category: {
    id: string;
    name: string;
    type: "EXPENSE" | "INCOME";
    color: string;
    icon: string;
  };
  paymentMethod: string;
  title: string;
  notes: string | null;
  receiptImage: string | null;
  date: string;
  isRecurring: boolean;
  createdAt: string;
  updatedAt: string;
}

export function serializeCategory(cat: {
  id: string;
  name: string;
  type: "EXPENSE" | "INCOME";
  color: string;
  icon: string;
  monthlyBudget: number | null;
  createdAt: Date;
  updatedAt: Date;
  _count?: { transactions: number };
}): SerializedCategory {
  return {
    id: cat.id,
    name: cat.name,
    type: cat.type,
    color: cat.color,
    icon: cat.icon,
    monthlyBudget: cat.monthlyBudget !== null ? fromMinorUnits(cat.monthlyBudget) : null,
    monthlyBudgetMinor: cat.monthlyBudget,
    createdAt: cat.createdAt.toISOString(),
    updatedAt: cat.updatedAt.toISOString(),
    ...(cat._count ? { _count: cat._count } : {}),
  };
}

export function serializeTransaction(tx: {
  id: string;
  type: "EXPENSE" | "INCOME";
  amount: number;
  currency: string;
  categoryId: string;
  category: {
    id: string;
    name: string;
    type: "EXPENSE" | "INCOME";
    color: string;
    icon: string;
  };
  paymentMethod: string;
  title: string;
  notes: string | null;
  receiptImage: string | null;
  date: Date;
  isRecurring: boolean;
  createdAt: Date;
  updatedAt: Date;
}): SerializedTransaction {
  return {
    id: tx.id,
    type: tx.type,
    amount: fromMinorUnits(tx.amount),
    amountMinor: tx.amount,
    currency: tx.currency,
    categoryId: tx.categoryId,
    category: tx.category,
    paymentMethod: tx.paymentMethod,
    title: tx.title,
    notes: tx.notes,
    receiptImage: tx.receiptImage ?? null,
    date: tx.date.toISOString(),
    isRecurring: tx.isRecurring,
    createdAt: tx.createdAt.toISOString(),
    updatedAt: tx.updatedAt.toISOString(),
  };
}
