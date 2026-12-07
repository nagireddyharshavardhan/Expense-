import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  Bot,
  Camera,
  Landmark,
  PieChart,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { getServerUser } from "@/lib/session";

async function HeaderAuthAction() {
  const user = await getServerUser();
  if (user) {
    return (
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:opacity-90"
      >
        Open Dashboard <ArrowRight className="h-4 w-4" />
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-2.5">
      <Link
        href="/login"
        className="rounded-xl px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
      >
        Sign In
      </Link>
      <Link
        href="/signup"
        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:opacity-90"
      >
        Get Started <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

export default function LandingPage() {
  const features = [
    {
      icon: Camera,
      title: "AI Receipt & Statement Scanner",
      desc: "Snap a bill via live mobile camera or upload PDF/CSV statements. Crop, rotate, extract line items with Gemini Vision, and catch duplicates automatically.",
    },
    {
      icon: Bot,
      title: "Conversational AI Copilot",
      desc: "Ask why spending jumped, compare months, plan savings goals, or log expenses from natural language with one-click confirmation.",
    },
    {
      icon: Landmark,
      title: "Automatic Bank Sync",
      desc: "Adapter-based integration supporting Plaid, India Account Aggregator (Setu/Finvu), and Sandbox simulation with encrypted tokens.",
    },
    {
      icon: PieChart,
      title: "Budgets, Goals & Analytics",
      desc: "Track category budgets with 80% and 100% alerts, monitor recurring bills, visualize trends, and export reports to CSV or PDF.",
    },
    {
      icon: ShieldCheck,
      title: "Bank-Grade Privacy & Security",
      desc: "User-scoped Postgres queries, httpOnly cookies, AES-256-GCM encrypted bank tokens, rate limiting, and full account deletion control.",
    },
    {
      icon: Wallet,
      title: "Multi-Currency & Responsive",
      desc: "Built for INR (₹), USD ($), EUR (€), and GBP (£) with light/dark mode and a mobile-first navigation experience.",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="text-lg">Expense++</span>
          </Link>
          <Suspense
            fallback={
              <Link
                href="/login"
                className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
              >
                Sign In
              </Link>
            }
          >
            <HeaderAuthAction />
          </Suspense>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-3xl text-center space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1 text-xs font-medium text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Personal Finance Copilot
            </div>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              Master every rupee with{" "}
              <span className="text-primary">intelligent</span> expense tracking
            </h1>
            <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">
              Scan bills with AI vision, sync bank accounts securely, enforce monthly budgets with smart alerts, and ask your personal AI assistant how to reach every savings goal faster.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-md hover:opacity-90"
              >
                Start Free Account <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-6 py-3 text-sm font-semibold hover:bg-muted"
              >
                Try Live Demo
              </Link>
            </div>
          </div>

          <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-border bg-card p-6 shadow-sm transition hover:border-primary/40"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <item.icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-semibold">{item.title}</h2>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        Expense++ • Built with Next.js, Prisma Postgres, Vercel Blob & Gemini AI
      </footer>
    </div>
  );
}
