import { handleSchedule } from "@vercel/schedules";
import { getPrisma } from "@/lib/prisma";
import { syncBankConnection } from "@/lib/bank/service";

export const POST = handleSchedule(async (metadata) => {
  console.log(
    `[Scheduled Bank Sync] ${metadata.name} execution ${metadata.executionId}`
  );
  const prisma = getPrisma();
  const connections = await prisma.bankConnection.findMany({
    where: { status: "connected" },
    select: { id: true, userId: true },
    take: 100,
  });

  for (const conn of connections) {
    try {
      await syncBankConnection(conn.id, conn.userId);
    } catch (err) {
      console.error(`[Scheduled Bank Sync] Failed ${conn.id}:`, err);
    }
  }
});
