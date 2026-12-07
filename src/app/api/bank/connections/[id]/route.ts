import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/session";
import { getPrisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { getBankAdapter } from "@/lib/bank/service";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const prisma = getPrisma();
  const existing = await prisma.bankConnection.findFirst({
    where: { id, userId: user.id },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Bank connection not found" },
      { status: 404 }
    );
  }

  try {
    const adapter = getBankAdapter(existing.provider);
    const token = decryptSecret(existing.encryptedAccessToken);
    await adapter.disconnect(token);
  } catch (err) {
    console.warn("[Bank Disconnect] Provider disconnect warning:", err);
  }

  await prisma.bankConnection.delete({ where: { id: existing.id } });
  return NextResponse.json({ success: true });
}
