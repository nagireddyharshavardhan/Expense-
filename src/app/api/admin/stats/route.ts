import { NextResponse } from "next/server";
import { requireAdminApiUser } from "@/lib/session";
import { getPrisma } from "@/lib/prisma";

/**
 * Admin-only app-level statistics endpoint.
 * Strictly returns aggregate counts only — never personal user transactions or details.
 */
export async function GET() {
  const { errorResponse } = await requireAdminApiUser();
  if (errorResponse) return errorResponse;

  try {
    const prisma = getPrisma();
    const [
      totalUsers,
      verifiedUsers,
      totalTransactions,
      totalBudgets,
      totalGoals,
      connectedBanks,
      totalChatMessages,
      totalAiInsights,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { emailVerified: true } }),
      prisma.transaction.count(),
      prisma.budget.count(),
      prisma.savingsGoal.count(),
      prisma.bankConnection.count({ where: { status: "connected" } }),
      prisma.chatMessage.count(),
      prisma.aiInsight.count(),
    ]);

    return NextResponse.json({
      stats: {
        totalUsers,
        verifiedUsers,
        totalTransactions,
        totalBudgets,
        totalGoals,
        connectedBanks,
        totalChatMessages,
        totalAiInsights,
      },
    });
  } catch (error) {
    console.error("[Admin Stats GET]", error);
    return NextResponse.json(
      { error: "Failed to load platform stats" },
      { status: 500 }
    );
  }
}
