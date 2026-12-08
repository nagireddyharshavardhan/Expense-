import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import {
  createSessionToken,
  hashPassword,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { seedSampleDatabase } from "@/lib/seed-data";

export async function POST() {
  try {
    const demoUser = await prisma.user.upsert({
      where: { email: "demo@ledgerflow.app" },
      update: {},
      create: {
        email: "demo@ledgerflow.app",
        name: "Demo Workspace",
        passwordHash: hashPassword("Demo@1234"),
      },
      select: { id: true, email: true, name: true },
    });

    const catCount = await prisma.category.count({
      where: { userId: demoUser.id },
    });
    if (catCount === 0) {
      await seedSampleDatabase(prisma, demoUser.id, { reset: false });
    }

    const token = createSessionToken(demoUser.id);
    const res = NextResponse.json({ user: demoUser });
    res.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());
    return res;
  } catch (error) {
    return handleApiError(error, "Failed to start demo session");
  }
}
