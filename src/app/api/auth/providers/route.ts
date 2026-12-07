import { NextResponse } from "next/server";
import { isGoogleOAuthConfigured } from "@/lib/auth";

export async function GET() {
  return NextResponse.json({
    googleEnabled: isGoogleOAuthConfigured(),
  });
}
