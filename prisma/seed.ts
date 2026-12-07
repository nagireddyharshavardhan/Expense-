import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import { getAuth } from "../src/lib/auth";
import { getPrisma } from "../src/lib/prisma";
import { ensureUserDefaultCategories } from "../src/lib/seed-user";
import { encryptSecret } from "../src/lib/crypto";
import { getMonthKey, getWeekKey } from "../src/lib/format";

async function ensureUser(
  email: string,
  password: string,
  name: string,
  role: "user" | "admin"
) {
  const prisma = getPrisma();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return prisma.user.update({
      where: { id: existing.id },
      data: { role, emailVerified: true, onboarded: true },
    });
  }

  const auth = getAuth();
  const created = await auth.api.signUpEmail({
    body: { email, password, name },
  });

  if (!created?.user?.id) {
    throw new Error(`Failed to create seed user ${email}`);
  }

  return prisma.user.update({
    where: { id: created.user.id },
    data: {
      role,
      emailVerified: true,
      onboarded: true,
      currency: "INR",
      dateFormat: "DD/MM/YYYY",
    },
  });
}

async function main() {
  const prisma = getPrisma();

  console.log("Seeding Expense++ database...");

  const demoUser = await ensureUser(
    "demo@expenseplusplus.app",
    "DemoPass123!",
    "Aarav Sharma",
    "user"
  );

  await ensureUser(
    "admin@expenseplusplus.app",
    "AdminPass123!",
    "Platform Admin",
    "admin"
  );

  await ensureUserDefaultCategories(demoUser.id);

  const categories = await prisma.category.findMany({
    where: { userId: demoUser.id },
  });

  const catByName = new Map(categories.map((c) => [c.name, c.id]));

  const existingTxCount = await prisma.transaction.count({
    where: { userId: demoUser.id },
  });

  if (existingTxCount === 0) {
    const now = new Date();
    const daysAgo = (d: number) => {
      const dt = new Date(now);
      dt.setDate(dt.getDate() - d);
      dt.setHours(12, 0, 0, 0);
      return dt;
    };

    const sampleTxs = [
      {
        title: "Monthly Salary Credit",
        merchant: "TechCorp India Pvt Ltd",
        amount: 95000,
        type: "income",
        categoryId: catByName.get("Salary"),
        date: daysAgo(2),
        paymentMethod: "Bank Transfer",
        source: "bank_sync",
        externalId: "seed-sal-cur",
      },
      {
        title: "Apartment Rent",
        merchant: "Prestige Estates",
        amount: 24000,
        type: "expense",
        categoryId: catByName.get("Rent & Housing"),
        date: daysAgo(3),
        paymentMethod: "Bank Transfer",
        source: "recurring",
      },
      {
        title: "Swiggy Dinner Order",
        merchant: "Swiggy",
        amount: 640,
        type: "expense",
        categoryId: catByName.get("Food & Dining"),
        date: daysAgo(1),
        paymentMethod: "UPI",
        source: "manual",
      },
      {
        title: "BigBasket Weekly Groceries",
        merchant: "BigBasket",
        amount: 3420,
        type: "expense",
        categoryId: catByName.get("Groceries"),
        date: daysAgo(4),
        paymentMethod: "UPI",
        source: "receipt",
      },
      {
        title: "Uber Airport Ride",
        merchant: "Uber India",
        amount: 890,
        type: "expense",
        categoryId: catByName.get("Transport"),
        date: daysAgo(5),
        paymentMethod: "UPI",
        source: "bank_sync",
        externalId: "seed-uber-1",
      },
      {
        title: "BESCOM Electricity Bill",
        merchant: "BESCOM",
        amount: 2150,
        type: "expense",
        categoryId: catByName.get("Utilities & Bills"),
        date: daysAgo(6),
        paymentMethod: "UPI",
        source: "manual",
      },
      {
        title: "Third Wave Coffee & Lunch",
        merchant: "Third Wave Coffee",
        amount: 780,
        type: "expense",
        categoryId: catByName.get("Food & Dining"),
        date: daysAgo(7),
        paymentMethod: "Card",
        source: "manual",
      },
      {
        title: "Netflix Ultra HD",
        merchant: "Netflix",
        amount: 649,
        type: "expense",
        categoryId: catByName.get("Subscriptions"),
        date: daysAgo(8),
        paymentMethod: "Card",
        source: "recurring",
      },
      {
        title: "UI/UX Freelance Retainer",
        merchant: "Acme Studio",
        amount: 18500,
        type: "income",
        categoryId: catByName.get("Freelance"),
        date: daysAgo(9),
        paymentMethod: "Bank Transfer",
        source: "manual",
      },
      {
        title: "Amazon Electronics Accessories",
        merchant: "Amazon.in",
        amount: 4299,
        type: "expense",
        categoryId: catByName.get("Shopping"),
        date: daysAgo(11),
        paymentMethod: "Card",
        source: "receipt",
      },
      {
        title: "Apollo Pharmacy Checkup & Meds",
        merchant: "Apollo Pharmacy",
        amount: 1450,
        type: "expense",
        categoryId: catByName.get("Healthcare"),
        date: daysAgo(13),
        paymentMethod: "UPI",
        source: "manual",
      },
      {
        title: "Zomato Weekend Brunch",
        merchant: "Zomato",
        amount: 1290,
        type: "expense",
        categoryId: catByName.get("Food & Dining"),
        date: daysAgo(14),
        paymentMethod: "UPI",
        source: "manual",
      },
      // Previous month data for trends
      {
        title: "Monthly Salary Credit",
        merchant: "TechCorp India Pvt Ltd",
        amount: 95000,
        type: "income",
        categoryId: catByName.get("Salary"),
        date: daysAgo(32),
        paymentMethod: "Bank Transfer",
        source: "bank_sync",
        externalId: "seed-sal-prev1",
      },
      {
        title: "Apartment Rent",
        merchant: "Prestige Estates",
        amount: 24000,
        type: "expense",
        categoryId: catByName.get("Rent & Housing"),
        date: daysAgo(33),
        paymentMethod: "Bank Transfer",
        source: "recurring",
      },
      {
        title: "Dining & Coffee Outings",
        merchant: "Bistro & Co",
        amount: 5400,
        type: "expense",
        categoryId: catByName.get("Food & Dining"),
        date: daysAgo(36),
        paymentMethod: "Card",
        source: "manual",
      },
      {
        title: "Monthly Groceries",
        merchant: "Blinkit & DMart",
        amount: 6800,
        type: "expense",
        categoryId: catByName.get("Groceries"),
        date: daysAgo(38),
        paymentMethod: "UPI",
        source: "manual",
      },
      {
        title: "Weekend Getaway Flight",
        merchant: "IndiGo",
        amount: 9400,
        type: "expense",
        categoryId: catByName.get("Travel"),
        date: daysAgo(42),
        paymentMethod: "Card",
        source: "manual",
      },
      // Two months ago
      {
        title: "Monthly Salary Credit",
        merchant: "TechCorp India Pvt Ltd",
        amount: 92000,
        type: "income",
        categoryId: catByName.get("Salary"),
        date: daysAgo(62),
        paymentMethod: "Bank Transfer",
        source: "bank_sync",
        externalId: "seed-sal-prev2",
      },
      {
        title: "Apartment Rent",
        merchant: "Prestige Estates",
        amount: 24000,
        type: "expense",
        categoryId: catByName.get("Rent & Housing"),
        date: daysAgo(63),
        paymentMethod: "Bank Transfer",
        source: "recurring",
      },
      {
        title: "Household & Groceries",
        merchant: "BigBasket",
        amount: 6100,
        type: "expense",
        categoryId: catByName.get("Groceries"),
        date: daysAgo(66),
        paymentMethod: "UPI",
        source: "manual",
      },
    ];

    await prisma.transaction.createMany({
      data: sampleTxs.map((t) => ({
        userId: demoUser.id,
        categoryId: t.categoryId ?? null,
        title: t.title,
        merchant: t.merchant,
        amount: t.amount,
        type: t.type,
        date: t.date,
        paymentMethod: t.paymentMethod,
        source: t.source,
        externalId: t.externalId ?? null,
      })),
    });
  }

  // Monthly budgets (including near-80% and over-100% triggers)
  const month = getMonthKey(new Date());
  const budgetSeeds = [
    { name: "Food & Dining", limitAmount: 3000 }, // 640+780+1290 = 2710 (~90%!)
    { name: "Shopping", limitAmount: 4000 }, // 4299 (>100%!)
    { name: "Groceries", limitAmount: 8000 }, // 3420 (~43%)
    { name: "Transport", limitAmount: 3500 },
  ];

  for (const b of budgetSeeds) {
    const categoryId = catByName.get(b.name);
    if (!categoryId) continue;
    await prisma.budget.upsert({
      where: {
        userId_categoryId_month: {
          userId: demoUser.id,
          categoryId,
          month,
        },
      },
      create: {
        userId: demoUser.id,
        categoryId,
        month,
        limitAmount: b.limitAmount,
      },
      update: {},
    });
  }

  // Recurring rules & subscriptions
  const recurringCount = await prisma.recurringRule.count({
    where: { userId: demoUser.id },
  });
  if (recurringCount === 0) {
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 5);
    const nextMonth = new Date();
    nextMonth.setDate(nextMonth.getDate() + 12);

    await prisma.recurringRule.createMany({
      data: [
        {
          userId: demoUser.id,
          categoryId: catByName.get("Rent & Housing") ?? null,
          title: "Apartment Rent",
          amount: 24000,
          type: "expense",
          frequency: "monthly",
          paymentMethod: "Bank Transfer",
          isSubscription: false,
          nextRunDate: nextMonth,
          active: true,
        },
        {
          userId: demoUser.id,
          categoryId: catByName.get("Subscriptions") ?? null,
          title: "Netflix Ultra HD",
          amount: 649,
          type: "expense",
          frequency: "monthly",
          paymentMethod: "Card",
          isSubscription: true,
          nextRunDate: nextWeek,
          active: true,
        },
        {
          userId: demoUser.id,
          categoryId: catByName.get("Subscriptions") ?? null,
          title: "Airtel Fiber Gigabit",
          amount: 1179,
          type: "expense",
          frequency: "monthly",
          paymentMethod: "UPI",
          isSubscription: true,
          nextRunDate: nextWeek,
          active: true,
        },
      ],
    });
  }

  // Savings goals
  const goalCount = await prisma.savingsGoal.count({
    where: { userId: demoUser.id },
  });
  if (goalCount === 0) {
    const decTarget = new Date(new Date().getFullYear(), 11, 31);
    const laptopGoal = await prisma.savingsGoal.create({
      data: {
        userId: demoUser.id,
        title: "MacBook / Laptop",
        targetAmount: 60000,
        currentAmount: 36500,
        targetDate: decTarget,
        color: "#10b981",
        icon: "laptop",
      },
    });
    await prisma.goalContribution.createMany({
      data: [
        {
          goalId: laptopGoal.id,
          userId: demoUser.id,
          amount: 20000,
          note: "Initial bonus allocation",
        },
        {
          goalId: laptopGoal.id,
          userId: demoUser.id,
          amount: 16500,
          note: "Monthly savings transfer",
        },
      ],
    });

    await prisma.savingsGoal.create({
      data: {
        userId: demoUser.id,
        title: "6-Month Emergency Fund",
        targetAmount: 250000,
        currentAmount: 145000,
        color: "#3b82f6",
        icon: "shield-check",
      },
    });
  }

  // Sandbox bank connection
  const bankCount = await prisma.bankConnection.count({
    where: { userId: demoUser.id },
  });
  if (bankCount === 0) {
    const conn = await prisma.bankConnection.create({
      data: {
        userId: demoUser.id,
        provider: "mock",
        institutionId: "hdfc_sandbox",
        institutionName: "HDFC Bank (Sandbox)",
        encryptedAccessToken: encryptSecret("mock-sandbox-token-hdfc-demo"),
        consentId: "consent_demo_hdfc_001",
        consentExpiresAt: new Date(Date.now() + 90 * 86400_000),
        cursor: "cursor_seed_01",
        status: "connected",
        lastSyncedAt: new Date(),
      },
    });

    await prisma.bankAccount.create({
      data: {
        connectionId: conn.id,
        userId: demoUser.id,
        externalAccountId: "hdfc_chk_4821",
        name: "HDFC Savings Max",
        mask: "4821",
        type: "savings",
        currency: "INR",
        currentBalance: 184250,
      },
    });

    await prisma.bankSyncLog.create({
      data: {
        connectionId: conn.id,
        userId: demoUser.id,
        status: "success",
        addedCount: 2,
        skippedDuplicateCount: 0,
      },
    });
  }

  // Weekly AI insight
  const weekKey = getWeekKey(new Date());
  await prisma.aiInsight.upsert({
    where: {
      userId_weekKey: { userId: demoUser.id, weekKey },
    },
    create: {
      userId: demoUser.id,
      weekKey,
      summary:
        "Your savings rate this month is strong (~62%), but Food & Dining is at 90% of budget and Shopping exceeded its cap by ₹299.",
      tips: [
        "Trim discretionary Food & Dining deliveries to stay under your ₹3,000 cap this month.",
        "Pause non-essential Shopping orders until next cycle to recover the ₹299 overage.",
        "Allocating ₹11,750/month keeps your MacBook goal on track before year-end.",
      ],
    },
    update: {},
  });

  console.log("Seed completed successfully!");
  console.log("Demo account: demo@expenseplusplus.app / DemoPass123!");
  console.log("Admin account: admin@expenseplusplus.app / AdminPass123!");
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
