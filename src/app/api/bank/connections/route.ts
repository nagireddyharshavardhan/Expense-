import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/session";
import { getPrisma } from "@/lib/prisma";
import { toNumber } from "@/lib/finance";

export async function GET() {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  const prisma = getPrisma();
  const connections = await prisma.bankConnection.findMany({
    where: { userId: user.id, status: { not: "disconnected" } },
    select: {
      id: true,
      provider: true,
      institutionId: true,
      institutionName: true,
      consentId: true,
      consentExpiresAt: true,
      status: true,
      lastSyncedAt: true,
      createdAt: true,
      // Explicitly omit encryptedAccessToken and cursor
      accounts: {
        select: {
          id: true,
          name: true,
          mask: true,
          type: true,
          currency: true,
          currentBalance: true,
        },
      },
      syncLogs: {
        orderBy: { syncedAt: "desc" },
        take: 5,
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    connections: connections.map((c) => ({
      ...c,
      accounts: c.accounts.map((a) => ({
        ...a,
        currentBalance: toNumber(a.currentBalance),
      })),
    })),
  });
}
