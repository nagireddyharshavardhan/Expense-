import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/session";
import { getPrisma } from "@/lib/prisma";
import { readPrivateFile } from "@/lib/storage";

export async function GET(request: NextRequest) {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  const key = request.nextUrl.searchParams.get("key")?.trim();
  if (!key) {
    return NextResponse.json({ error: "Missing file key" }, { status: 400 });
  }

  // Verify ownership: key must embed userId folder OR belong to a transaction owned by user
  const ownsFolder =
    key.startsWith(`blob:receipts/${user.id}/`) ||
    key.startsWith(`local:receipts/${user.id}/`) ||
    key.startsWith(`blob:avatars/${user.id}/`) ||
    key.startsWith(`local:avatars/${user.id}/`);

  if (!ownsFolder) {
    const prisma = getPrisma();
    const tx = await prisma.transaction.findFirst({
      where: { userId: user.id, receiptUrl: key },
      select: { id: true },
    });
    if (!tx && user.image !== key) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const file = await readPrivateFile(key);
  if (!file) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const body = Buffer.isBuffer(file.stream)
    ? new Uint8Array(file.stream)
    : file.stream;

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "private, max-age=300",
    },
  });
}
