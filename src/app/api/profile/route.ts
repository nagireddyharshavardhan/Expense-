import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/session";
import { getPrisma } from "@/lib/prisma";
import { profileUpdateSchema } from "@/lib/validation";
import { deletePrivateFile } from "@/lib/storage";

export async function GET() {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  return NextResponse.json({ user });
}

export async function PATCH(request: NextRequest) {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid profile data", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const prisma = getPrisma();
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: parsed.data,
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        image: true,
        role: true,
        currency: true,
        dateFormat: true,
        theme: true,
        onboarded: true,
        weeklyInsightsEnabled: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("[Profile PATCH]", error);
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  try {
    const prisma = getPrisma();
    const txsWithReceipts = await prisma.transaction.findMany({
      where: { userId: user.id, receiptUrl: { not: null } },
      select: { receiptUrl: true },
    });

    for (const tx of txsWithReceipts) {
      if (tx.receiptUrl && (tx.receiptUrl.startsWith("blob:") || tx.receiptUrl.startsWith("local:"))) {
        await deletePrivateFile(tx.receiptUrl);
      }
    }

    if (user.image && (user.image.startsWith("blob:") || user.image.startsWith("local:"))) {
      await deletePrivateFile(user.image);
    }

    await prisma.user.delete({
      where: { id: user.id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Profile DELETE]", error);
    return NextResponse.json(
      { error: "Failed to delete account" },
      { status: 500 }
    );
  }
}
