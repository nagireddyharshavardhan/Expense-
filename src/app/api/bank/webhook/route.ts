import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { getPrisma } from "@/lib/prisma";
import { syncBankConnection } from "@/lib/bank/service";

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const webhookSecret = process.env.PLAID_WEBHOOK_SECRET;

    if (webhookSecret) {
      const signature = request.headers.get("x-webhook-signature") || "";
      const expected = crypto
        .createHmac("sha256", webhookSecret)
        .update(rawBody)
        .digest("hex");
      if (signature !== expected) {
        return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
      }
    }

    const payload = JSON.parse(rawBody) as {
      consentId?: string;
      item_id?: string;
      webhook_code?: string;
    };

    const identifier = payload.consentId || payload.item_id;
    if (!identifier) {
      return NextResponse.json({ received: true, synced: 0 });
    }

    const prisma = getPrisma();
    const connection = await prisma.bankConnection.findFirst({
      where: { consentId: identifier, status: "connected" },
    });

    if (!connection) {
      return NextResponse.json({ received: true, synced: 0 });
    }

    const res = await syncBankConnection(connection.id, connection.userId);
    return NextResponse.json({ received: true, synced: res.addedCount });
  } catch (error) {
    console.error("[Bank Webhook POST]", error);
    return NextResponse.json(
      { error: "Webhook processing error" },
      { status: 400 }
    );
  }
}
