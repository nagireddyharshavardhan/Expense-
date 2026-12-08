import type { Prisma } from "@prisma/client";
import { getMonthBounds } from "./format";
import { prisma } from "./prisma";
import { monthSchema } from "./validators";

export interface TransactionFilterParams {
  userId: string;
  month?: string | null;
  type?: string | null;
  categoryId?: string | null;
  paymentMethod?: string | null;
  search?: string | null;
  sortBy?: string | null;
  sortOrder?: string | null;
  limit?: number | null;
}

export function parseTransactionFilterParams(
  searchParams: URLSearchParams,
  userId: string
): TransactionFilterParams {
  const limitRaw = searchParams.get("limit");
  const limitParsed = limitRaw ? Number(limitRaw) : null;
  return {
    userId,
    month: searchParams.get("month"),
    type: searchParams.get("type"),
    categoryId: searchParams.get("categoryId"),
    paymentMethod: searchParams.get("paymentMethod"),
    search: searchParams.get("search"),
    sortBy: searchParams.get("sortBy"),
    sortOrder: searchParams.get("sortOrder"),
    limit:
      limitParsed !== null && Number.isFinite(limitParsed) && limitParsed > 0
        ? Math.min(Math.floor(limitParsed), 500)
        : null,
  };
}

export async function queryFilteredTransactions(params: TransactionFilterParams) {
  const where: Prisma.TransactionWhereInput = {
    userId: params.userId,
  };

  if (params.month && params.month !== "ALL") {
    const parsedMonth = monthSchema.parse(params.month);
    const { start, end } = getMonthBounds(parsedMonth);
    where.date = { gte: start, lt: end };
  }

  if (params.type === "EXPENSE" || params.type === "INCOME") {
    where.type = params.type;
  }

  if (params.categoryId && params.categoryId !== "ALL") {
    where.categoryId = params.categoryId;
  }

  if (params.paymentMethod && params.paymentMethod !== "ALL") {
    where.paymentMethod = params.paymentMethod;
  }

  const sortOrder: Prisma.SortOrder =
    params.sortOrder === "asc" ? "asc" : "desc";

  let orderBy: Prisma.TransactionOrderByWithRelationInput[] = [
    { date: sortOrder },
    { createdAt: "desc" },
  ];

  if (params.sortBy === "amount") {
    orderBy = [{ amount: sortOrder }, { date: "desc" }];
  } else if (params.sortBy === "title") {
    orderBy = [{ title: sortOrder }, { date: "desc" }];
  }

  const rows = await prisma.transaction.findMany({
    where,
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
    orderBy,
  });

  const searchTerm = params.search?.trim().toLowerCase();
  const filtered = searchTerm
    ? rows.filter((tx) => {
        const haystack = [
          tx.title,
          tx.notes ?? "",
          tx.category.name,
          tx.paymentMethod,
          tx.currency,
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(searchTerm);
      })
    : rows;

  return params.limit ? filtered.slice(0, params.limit) : filtered;
}
