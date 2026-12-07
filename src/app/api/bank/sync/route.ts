import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/session";
import { getPrisma } from "@/lib/prisma";
import { syncBankConnection } from "@/lib/bank/service";

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json().catch(() => ({}));
    const connectionId =
      typeof body.connectionId === "string" ? body.connectionId : null;

    const prisma = getPrisma();
    const connections = await prisma.bankConnection.findMany({
      where: {
        userId: user.id,
        status: "connected",
        ...(connectionId ? { id: connectionId } : {}),
      },
      select: { id: true, institutionName: true },
    });

    if (connections.length === 0) {
      return NextResponse.json(
        { error: "No connected bank accounts found." },
        { status: 404 }
      );
    }

    const results = [];
    for (const conn of connections) {
      const res = await syncBankConnection(conn.id, user.id);
      results.push({
        connectionId: conn.id,
        institutionName: conn.institutionName,
        ...res,
      });
    }

    return NextResponse.json({ results });
  } catch (error) {
    console.error("[Bank Sync POST]", error);
    return NextResponse.json(
      { error: "Failed to sync bank transactions" },
      { status: 500 }
    );
  }
}
