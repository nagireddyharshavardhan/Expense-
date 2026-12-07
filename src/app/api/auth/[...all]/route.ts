import { NextRequest } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const handler = toNextJsHandler(getAuth());
  return handler.GET(request);
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const path = request.nextUrl.pathname;

  // Apply stricter rate limits on credential & password reset mutations
  if (
    path.includes("sign-in") ||
    path.includes("sign-up") ||
    path.includes("forget-password") ||
    path.includes("request-password-reset") ||
    path.includes("reset-password")
  ) {
    const limit = 20;
    const rl = await checkRateLimit({
      key: `auth:${ip}:${path}`,
      limit,
      windowSeconds: 60,
    });
    if (!rl.allowed) {
      return rateLimitExceededResponse(rl, limit);
    }
  }

  const handler = toNextJsHandler(getAuth());
  return handler.POST(request);
}
