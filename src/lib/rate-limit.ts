import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";

interface RateLimitOptions {
  key: string;
  limit: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
}

const memoryBuckets = new Map<string, { count: number; resetAtMs: number }>();

function checkMemoryRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): RateLimitResult {
  const now = Date.now();
  const existing = memoryBuckets.get(key);
  if (!existing || existing.resetAtMs <= now) {
    const resetAtMs = now + windowSeconds * 1000;
    memoryBuckets.set(key, { count: 1, resetAtMs });
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      resetAt: new Date(resetAtMs),
    };
  }
  existing.count += 1;
  return {
    allowed: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    resetAt: new Date(existing.resetAtMs),
  };
}

/**
 * Distributed fixed-window rate limiter backed by PostgreSQL with in-memory fallback.
 */
export async function checkRateLimit({
  key,
  limit,
  windowSeconds,
}: RateLimitOptions): Promise<RateLimitResult> {
  if (!process.env.DATABASE_URL && !process.env.DATABASE_URL_POOLED) {
    return checkMemoryRateLimit(key, limit, windowSeconds);
  }

  try {
    const prisma = getPrisma();
    const now = new Date();
    const resetAt = new Date(now.getTime() + windowSeconds * 1000);

    const existing = await prisma.rateLimitEntry.findUnique({ where: { key } });
    if (!existing || existing.resetAt <= now) {
      const updated = await prisma.rateLimitEntry.upsert({
        where: { key },
        create: { key, count: 1, resetAt },
        update: { count: 1, resetAt },
      });
      return {
        allowed: true,
        remaining: Math.max(0, limit - 1),
        resetAt: updated.resetAt,
      };
    }

    const updated = await prisma.rateLimitEntry.update({
      where: { key },
      data: { count: { increment: 1 } },
    });

    return {
      allowed: updated.count <= limit,
      remaining: Math.max(0, limit - updated.count),
      resetAt: updated.resetAt,
    };
  } catch {
    return checkMemoryRateLimit(key, limit, windowSeconds);
  }
}

export function rateLimitHeaders(res: RateLimitResult, limit: number) {
  return {
    "X-RateLimit-Limit": String(limit),
    "X-RateLimit-Remaining": String(res.remaining),
    "X-RateLimit-Reset": String(Math.floor(res.resetAt.getTime() / 1000)),
  };
}

export function rateLimitExceededResponse(res: RateLimitResult, limit: number) {
  const retryAfter = Math.max(
    1,
    Math.ceil((res.resetAt.getTime() - Date.now()) / 1000)
  );
  return NextResponse.json(
    {
      error: "Too many requests. Please wait before trying again.",
      retryAfterSeconds: retryAfter,
    },
    {
      status: 429,
      headers: {
        ...rateLimitHeaders(res, limit),
        "Retry-After": String(retryAfter),
      },
    }
  );
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") || "unknown";
}
