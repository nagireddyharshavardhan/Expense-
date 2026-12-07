import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins/admin";
import { getPrisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { ensureUserDefaultCategories } from "@/lib/seed-user";

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
}

function createAuthInstance() {
  const googleConfigured = isGoogleOAuthConfigured();

  return betterAuth({
    appName: "Expense++",
    baseURL: process.env.BETTER_AUTH_URL || undefined,
    secret: process.env.BETTER_AUTH_SECRET,
    database: prismaAdapter(getPrisma(), {
      provider: "postgresql",
    }),
    trustedOrigins: [
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "https://*.vercel.app",
      ...(process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : []),
      ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
    ],
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      minPasswordLength: 8,
      async sendResetPassword({ user, url }) {
        await sendEmail({
          to: user.email,
          subject: "Reset your Expense++ password",
          text: `Hi ${user.name || "there"},\n\nClick the link below to reset your Expense++ password:\n${url}\n\nIf you did not request this, you can safely ignore this email.`,
          html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;"><h2>Reset your Expense++ password</h2><p>Hi ${user.name || "there"},</p><p>Click the button below to set a new password:</p><p><a href="${url}" style="display:inline-block;background:#10b981;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">Reset Password</a></p><p style="color:#64748b;font-size:13px;">Or copy this URL: ${url}</p></div>`,
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      async sendVerificationEmail({ user, url }) {
        await sendEmail({
          to: user.email,
          subject: "Verify your Expense++ email",
          text: `Hi ${user.name || "there"},\n\nVerify your email address by visiting:\n${url}`,
          html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;"><h2>Verify your email</h2><p>Hi ${user.name || "there"},</p><p>Confirm your email address for Expense++:</p><p><a href="${url}" style="display:inline-block;background:#10b981;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">Verify Email</a></p><p style="color:#64748b;font-size:13px;">Or copy this URL: ${url}</p></div>`,
        });
      },
    },
    socialProviders: googleConfigured
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
          },
        }
      : undefined,
    user: {
      additionalFields: {
        currency: {
          type: "string",
          defaultValue: "INR",
          required: false,
        },
        dateFormat: {
          type: "string",
          defaultValue: "DD/MM/YYYY",
          required: false,
        },
        theme: {
          type: "string",
          defaultValue: "system",
          required: false,
        },
        onboarded: {
          type: "boolean",
          defaultValue: false,
          required: false,
        },
        weeklyInsightsEnabled: {
          type: "boolean",
          defaultValue: true,
          required: false,
        },
      },
      deleteUser: {
        enabled: true,
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
      cookieCache: {
        enabled: true,
        maxAge: 5 * 60,
      },
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 60,
    },
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            try {
              await ensureUserDefaultCategories(user.id);
            } catch (err) {
              console.error("[Auth] Failed seeding default categories:", err);
            }
          },
        },
      },
    },
    plugins: [admin(), nextCookies()],
  });
}

type AuthInstance = ReturnType<typeof createAuthInstance>;

const globalForAuth = globalThis as unknown as {
  betterAuthInstance?: AuthInstance;
};

export function getAuth(): AuthInstance {
  if (!globalForAuth.betterAuthInstance) {
    globalForAuth.betterAuthInstance = createAuthInstance();
  }
  return globalForAuth.betterAuthInstance;
}
