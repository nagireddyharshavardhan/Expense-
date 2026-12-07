import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/session";
import { getAllBankAdapters } from "@/lib/bank/service";

export async function GET() {
  const { errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  const adapters = getAllBankAdapters();
  const providers = adapters.map((adapter) => ({
    id: adapter.id,
    name: adapter.displayName,
    liveConfigured: adapter.isLiveConfigured(),
    institutions: adapter.listInstitutions(),
  }));

  return NextResponse.json({ providers });
}
