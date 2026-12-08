import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireSessionUser } from "@/lib/auth";
import { escapeCsvCell, fromMinorUnits } from "@/lib/format";
import {
  parseTransactionFilterParams,
  queryFilteredTransactions,
} from "@/lib/queries";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireSessionUser();
    if (auth.errorResponse) return auth.errorResponse;

    const params = parseTransactionFilterParams(
      request.nextUrl.searchParams,
      auth.user.id
    );
    params.limit = null; // Export all matching rows
    const transactions = await queryFilteredTransactions(params);

    const headers = [
      "ID",
      "Date",
      "Type",
      "Title",
      "Category",
      "Amount",
      "Currency",
      "Payment Method",
      "Recurring",
      "Notes",
    ];

    const lines = [
      headers.map(escapeCsvCell).join(","),
      ...transactions.map((tx) =>
        [
          tx.id,
          tx.date.toISOString().slice(0, 10),
          tx.type,
          tx.title,
          tx.category.name,
          fromMinorUnits(tx.amount).toFixed(2),
          tx.currency,
          tx.paymentMethod,
          tx.isRecurring ? "Yes" : "No",
          tx.notes ?? "",
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];

    const csvContent = "\uFEFF" + lines.join("\r\n");
    const monthSuffix = params.month && params.month !== "ALL" ? params.month : "all";
    const filename = `ledgerflow-transactions-${monthSuffix}.csv`;

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to export CSV");
  }
}
