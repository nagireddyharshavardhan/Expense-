import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { requireSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resetToFreshDatabase, seedSampleDatabase } from "@/lib/seed-data";

const seedRequestSchema = z.object({
  action: z.enum(["sample", "fresh"]).default("sample"),
});

export async function POST(request: NextRequest) {
  try {
    const auth = await requireSessionUser();
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json().catch(() => ({}));
    const { action } = seedRequestSchema.parse(body);

    const result =
      action === "fresh"
        ? await resetToFreshDatabase(prisma, auth.user.id)
        : await seedSampleDatabase(prisma, auth.user.id, { reset: true });

    return NextResponse.json({
      ok: true,
      action,
      ...result,
    });
  } catch (error) {
    return handleApiError(error, "Failed to update dataset");
  }
}
