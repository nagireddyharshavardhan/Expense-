import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError } from "@/lib/api-utils";
import {
  createSessionToken,
  hashPassword,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ensureDefaultCategories } from "@/lib/seed-data";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(100),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = registerSchema.parse(body);

    const existing = await prisma.user.findUnique({
      where: { email: parsed.email },
      select: { id: true },
    });
    if (existing) {
      return jsonError("An account with this email already exists", 409);
    }

    const user = await prisma.$transaction(
      async (tx) => {
        const created = await tx.user.create({
          data: {
            name: parsed.name,
            email: parsed.email,
            passwordHash: hashPassword(parsed.password),
          },
          select: { id: true, email: true, name: true },
        });
        await ensureDefaultCategories(tx, created.id);
        return created;
      },
      { timeout: 30000, maxWait: 10000 }
    );

    const token = createSessionToken(user.id);
    const res = NextResponse.json({ user }, { status: 201 });
    res.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());
    return res;
  } catch (error) {
    return handleApiError(error, "Failed to create account");
  }
}
