import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/session";
import { getPrisma } from "@/lib/prisma";
import { escapeCsvCell } from "@/lib/csv";
import { toNumber } from "@/lib/finance";

export async function GET(request: NextRequest) {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  const format = request.nextUrl.searchParams.get("format") || "csv";
  const type = request.nextUrl.searchParams.get("type");
  const startDate = request.nextUrl.searchParams.get("startDate");
  const endDate = request.nextUrl.searchParams.get("endDate");

  const prisma = getPrisma();
  const txs = await prisma.transaction.findMany({
    where: {
      userId: user.id,
      ...(type === "expense" || type === "income" ? { type } : {}),
      ...(startDate || endDate
        ? {
            date: {
              ...(startDate ? { gte: new Date(startDate) } : {}),
              ...(endDate ? { lte: new Date(endDate) } : {}),
            },
          }
        : {}),
    },
    include: { category: true },
    orderBy: { date: "desc" },
    take: 2000,
  });

  if (format === "json") {
    return NextResponse.json({
      currency: user.currency,
      dateFormat: user.dateFormat,
      userName: user.name,
      transactions: txs.map((t) => ({
        date: t.date.toISOString().slice(0, 10),
        title: t.title,
        merchant: t.merchant || "",
        category: t.category?.name || "Uncategorized",
        type: t.type,
        amount: toNumber(t.amount),
        paymentMethod: t.paymentMethod,
        source: t.source,
        notes: t.notes || "",
      })),
    });
  }

  const header = [
    "Date",
    "Title",
    "Merchant",
    "Category",
    "Type",
    "Amount",
    "Payment Method",
    "Source",
    "Notes",
  ].join(",");

  const lines = txs.map((t) =>
    [
      escapeCsvCell(t.date.toISOString().slice(0, 10)),
      escapeCsvCell(t.title),
      escapeCsvCell(t.merchant || ""),
      escapeCsvCell(t.category?.name || "Uncategorized"),
      escapeCsvCell(t.type),
      escapeCsvCell(toNumber(t.amount)),
      escapeCsvCell(t.paymentMethod),
      escapeCsvCell(t.source),
      escapeCsvCell(t.notes || ""),
    ].join(",")
  );

  const csvContent = [header, ...lines].join("\n");
  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="expense-plus-transactions-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
