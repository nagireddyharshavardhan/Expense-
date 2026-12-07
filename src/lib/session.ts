import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { ensureUserDefaultCategories } from "@/lib/seed-user";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  role: string;
  currency: string;
  dateFormat: string;
  theme: string;
  onboarded: boolean;
  weeklyInsightsEnabled: boolean;
  createdAt: Date;
}

export async function getServerUser(): Promise<AuthenticatedUser | null> {
  try {
    const auth = getAuth();
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    if (!session?.user?.id) return null;

    const prisma = getPrisma();
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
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
    return user;
  } catch {
    return null;
  }
}

export async function requirePageUser(): Promise<AuthenticatedUser> {
  const user = await getServerUser();
  if (!user) {
    redirect("/login");
  }
  await ensureUserDefaultCategories(user.id);
  return user;
}

export async function requireAdminPageUser(): Promise<AuthenticatedUser> {
  const user = await requirePageUser();
  if (user.role !== "admin") {
    redirect("/dashboard");
  }
  return user;
}

export async function requireApiUser(): Promise<
  | { user: AuthenticatedUser; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const user = await getServerUser();
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Unauthorized. Please sign in." },
        { status: 401 }
      ),
    };
  }
  return { user, errorResponse: null };
}

export async function requireAdminApiUser(): Promise<
  | { user: AuthenticatedUser; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const authResult = await requireApiUser();
  if (authResult.errorResponse) return authResult;
  if (authResult.user.role !== "admin") {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Forbidden. Admin access required." },
        { status: 403 }
      ),
    };
  }
  return authResult;
}
