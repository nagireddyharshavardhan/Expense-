import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/session";
import { getPrisma } from "@/lib/prisma";
import { bankConnectSchema } from "@/lib/validation";
import { encryptSecret } from "@/lib/crypto";
import { getBankAdapter, syncBankConnection } from "@/lib/bank/service";
import { toNumber } from "@/lib/finance";

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = bankConnectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const adapter = getBankAdapter(parsed.data.provider);
    const exchanged = await adapter.exchangeToken({
      institutionId: parsed.data.institutionId,
      institutionName: parsed.data.institutionName,
      publicToken: parsed.data.publicToken,
      userId: user.id,
    });

    const prisma = getPrisma();
    const connection = await prisma.bankConnection.create({
      data: {
        userId: user.id,
        provider: adapter.id,
        institutionId: parsed.data.institutionId,
        institutionName: parsed.data.institutionName,
        encryptedAccessToken: encryptSecret(exchanged.accessToken),
        consentId: exchanged.consentId,
        consentExpiresAt: exchanged.consentExpiresAt,
        status: "connected",
        accounts: {
          create: exchanged.accounts.map((acc) => ({
            userId: user.id,
            externalAccountId: acc.externalAccountId,
            name: acc.name,
            mask: acc.mask,
            type: acc.type,
            currency: acc.currency,
            currentBalance: acc.currentBalance,
          })),
        },
      },
      select: {
        id: true,
        provider: true,
        institutionId: true,
        institutionName: true,
        consentId: true,
        consentExpiresAt: true,
        status: true,
        accounts: true,
      },
    });

    const syncResult = await syncBankConnection(connection.id, user.id);

    return NextResponse.json(
      {
        connection: {
          ...connection,
          lastSyncedAt: syncResult.lastSyncedAt,
          accounts: connection.accounts.map((a) => ({
            ...a,
            currentBalance: toNumber(a.currentBalance),
          })),
        },
        syncResult,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[Bank Connect POST]", error);
    const msg =
      error instanceof Error ? error.message : "Failed to connect bank account";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
