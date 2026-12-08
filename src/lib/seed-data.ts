import type { Prisma, PrismaClient } from "@prisma/client";
import { getMonthKey, toMinorUnits } from "./format";

export interface SeedCategoryDef {
  name: string;
  type: "EXPENSE" | "INCOME";
  color: string;
  icon: string;
  monthlyBudget: number | null; // major units
}

export const DEFAULT_CATEGORIES: SeedCategoryDef[] = [
  {
    name: "Food & Dining",
    type: "EXPENSE",
    color: "#f97316",
    icon: "Utensils",
    monthlyBudget: 9000,
  },
  {
    name: "Groceries",
    type: "EXPENSE",
    color: "#10b981",
    icon: "ShoppingCart",
    monthlyBudget: 8000,
  },
  {
    name: "Housing & Rent",
    type: "EXPENSE",
    color: "#6366f1",
    icon: "Home",
    monthlyBudget: 24000,
  },
  {
    name: "Transport",
    type: "EXPENSE",
    color: "#0ea5e9",
    icon: "Car",
    monthlyBudget: 4500,
  },
  {
    name: "Utilities & Bills",
    type: "EXPENSE",
    color: "#f59e0b",
    icon: "Zap",
    monthlyBudget: 5000,
  },
  {
    name: "Shopping",
    type: "EXPENSE",
    color: "#ec4899",
    icon: "ShoppingBag",
    monthlyBudget: 6000,
  },
  {
    name: "Entertainment",
    type: "EXPENSE",
    color: "#8b5cf6",
    icon: "Film",
    monthlyBudget: 3500,
  },
  {
    name: "Health & Fitness",
    type: "EXPENSE",
    color: "#f43f5e",
    icon: "HeartPulse",
    monthlyBudget: 4000,
  },
  {
    name: "Salary",
    type: "INCOME",
    color: "#059669",
    icon: "Briefcase",
    monthlyBudget: null,
  },
  {
    name: "Freelance",
    type: "INCOME",
    color: "#14b8a6",
    icon: "Laptop",
    monthlyBudget: null,
  },
  {
    name: "Investments",
    type: "INCOME",
    color: "#3b82f6",
    icon: "TrendingUp",
    monthlyBudget: null,
  },
];

function makeIsoDateInMonth(
  anchor: Date,
  monthsAgo: number,
  day: number,
  hour = 12
): Date {
  const targetYear = anchor.getFullYear();
  const targetMonth = anchor.getMonth() - monthsAgo;
  const maxDayInMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const safeDay = Math.min(day, maxDayInMonth);
  return new Date(Date.UTC(targetYear, targetMonth, safeDay, hour, 30, 0, 0));
}

export async function ensureDefaultCategories(
  db: PrismaClient | Prisma.TransactionClient,
  userId: string
) {
  const map = new Map<string, { id: string; type: "EXPENSE" | "INCOME" }>();
  for (const cat of DEFAULT_CATEGORIES) {
    const record = await db.category.upsert({
      where: { userId_name_type: { userId, name: cat.name, type: cat.type } },
      update: {
        color: cat.color,
        icon: cat.icon,
        monthlyBudget:
          cat.monthlyBudget !== null ? toMinorUnits(cat.monthlyBudget) : null,
      },
      create: {
        userId,
        name: cat.name,
        type: cat.type,
        color: cat.color,
        icon: cat.icon,
        monthlyBudget:
          cat.monthlyBudget !== null ? toMinorUnits(cat.monthlyBudget) : null,
      },
    });
    map.set(`${cat.type}:${cat.name}`, { id: record.id, type: record.type });
  }
  return map;
}

export async function seedSampleDatabase(
  prisma: PrismaClient,
  userId: string,
  options: { reset?: boolean } = {}
) {
  const anchor = new Date();
  const { reset = false } = options;

  return prisma.$transaction(
    async (tx) => {
      if (reset) {
        await tx.categoryBudget.deleteMany({
          where: { monthlyBudget: { userId } },
        });
        await tx.monthlyBudget.deleteMany({ where: { userId } });
        await tx.transaction.deleteMany({ where: { userId } });
        await tx.category.deleteMany({ where: { userId } });
      }
      const catMap = await ensureDefaultCategories(tx, userId);
      const catId = (type: "EXPENSE" | "INCOME", name: string) => {
        const found = catMap.get(`${type}:${name}`);
        if (!found) {
          throw new Error(`Missing seeded category ${type}:${name}`);
        }
        return found.id;
      };

      const existingCount = await tx.transaction.count({ where: { userId } });
    let insertedTransactions = 0;

    if (reset || existingCount === 0) {
      const sampleTransactions = [
        // Current month (0 months ago)
        {
          type: "INCOME" as const,
          amount: 118000,
          currency: "INR",
          categoryId: catId("INCOME", "Salary"),
          paymentMethod: "Bank Transfer",
          title: "Monthly Tech Salary",
          notes: "November payroll deposit",
          date: makeIsoDateInMonth(anchor, 0, 1, 9),
          isRecurring: true,
        },
        {
          type: "INCOME" as const,
          amount: 18500,
          currency: "INR",
          categoryId: catId("INCOME", "Freelance"),
          paymentMethod: "Bank Transfer",
          title: "UI Design Consultation",
          notes: "Design system audit sprint",
          date: makeIsoDateInMonth(anchor, 0, 14, 16),
          isRecurring: false,
        },
        {
          type: "INCOME" as const,
          amount: 4200,
          currency: "INR",
          categoryId: catId("INCOME", "Investments"),
          paymentMethod: "Bank Transfer",
          title: "Mutual Fund Dividend",
          notes: "Quarterly index payout",
          date: makeIsoDateInMonth(anchor, 0, 19, 10),
          isRecurring: false,
        },
        {
          type: "EXPENSE" as const,
          amount: 24000,
          currency: "INR",
          categoryId: catId("EXPENSE", "Housing & Rent"),
          paymentMethod: "Bank Transfer",
          title: "Apartment Monthly Rent",
          notes: "2BHK flat rent & maintenance",
          date: makeIsoDateInMonth(anchor, 0, 2, 10),
          isRecurring: true,
        },
        {
          type: "EXPENSE" as const,
          amount: 3420,
          currency: "INR",
          categoryId: catId("EXPENSE", "Groceries"),
          paymentMethod: "UPI",
          title: "BigBasket Weekly Stockup",
          notes: "Fresh produce, dairy, staples",
          date: makeIsoDateInMonth(anchor, 0, 4, 18),
          isRecurring: false,
        },
        {
          type: "EXPENSE" as const,
          amount: 1850,
          currency: "INR",
          categoryId: catId("EXPENSE", "Utilities & Bills"),
          paymentMethod: "UPI",
          title: "BESCOM Electricity Bill",
          notes: "Monthly meter billing",
          date: makeIsoDateInMonth(anchor, 0, 6, 11),
          isRecurring: true,
        },
        {
          type: "EXPENSE" as const,
          amount: 999,
          currency: "INR",
          categoryId: catId("EXPENSE", "Utilities & Bills"),
          paymentMethod: "Credit Card",
          title: "ACT Fibernet Broadband",
          notes: "300 Mbps fiber plan",
          date: makeIsoDateInMonth(anchor, 0, 7, 13),
          isRecurring: true,
        },
        {
          type: "EXPENSE" as const,
          amount: 1480,
          currency: "INR",
          categoryId: catId("EXPENSE", "Food & Dining"),
          paymentMethod: "Credit Card",
          title: "Third Wave Coffee & Brunch",
          notes: "Weekend catch-up",
          date: makeIsoDateInMonth(anchor, 0, 8, 11),
          isRecurring: false,
        },
        {
          type: "EXPENSE" as const,
          amount: 860,
          currency: "INR",
          categoryId: catId("EXPENSE", "Transport"),
          paymentMethod: "UPI",
          title: "Uber Airport & Metro Card",
          notes: "Weekly commute recharge",
          date: makeIsoDateInMonth(anchor, 0, 10, 17),
          isRecurring: false,
        },
        {
          type: "EXPENSE" as const,
          amount: 4850,
          currency: "INR",
          categoryId: catId("EXPENSE", "Shopping"),
          paymentMethod: "Credit Card",
          title: "Uniqlo Winter Pullover",
          notes: "Seasonal wardrobe refresh",
          date: makeIsoDateInMonth(anchor, 0, 12, 19),
          isRecurring: false,
        },
        {
          type: "EXPENSE" as const,
          amount: 2650,
          currency: "INR",
          categoryId: catId("EXPENSE", "Groceries"),
          paymentMethod: "Debit Card",
          title: "Nature's Basket",
          notes: "Coffee beans, olive oil, snacks",
          date: makeIsoDateInMonth(anchor, 0, 15, 18),
          isRecurring: false,
        },
        {
          type: "EXPENSE" as const,
          amount: 2150,
          currency: "INR",
          categoryId: catId("EXPENSE", "Health & Fitness"),
          paymentMethod: "UPI",
          title: "Cult.fit Gym & Pharmacy",
          notes: "Monthly pass & vitamins",
          date: makeIsoDateInMonth(anchor, 0, 16, 8),
          isRecurring: true,
        },
        {
          type: "EXPENSE" as const,
          amount: 2490,
          currency: "INR",
          categoryId: catId("EXPENSE", "Food & Dining"),
          paymentMethod: "UPI",
          title: "Swiggy Dinner Orders",
          notes: "Weeknight takeout",
          date: makeIsoDateInMonth(anchor, 0, 18, 20),
          isRecurring: false,
        },
        {
          type: "EXPENSE" as const,
          amount: 1649,
          currency: "INR",
          categoryId: catId("EXPENSE", "Entertainment"),
          paymentMethod: "Credit Card",
          title: "PVR IMAX & Streaming",
          notes: "Movie tickets + Spotify/Netflix",
          date: makeIsoDateInMonth(anchor, 0, 20, 21),
          isRecurring: false,
        },
        {
          type: "EXPENSE" as const,
          amount: 1920,
          currency: "INR",
          categoryId: catId("EXPENSE", "Transport"),
          paymentMethod: "Cash",
          title: "Fuel & Highway Toll",
          notes: "Weekend drive refill",
          date: makeIsoDateInMonth(anchor, 0, 22, 14),
          isRecurring: false,
        },
        {
          type: "EXPENSE" as const,
          amount: 3890,
          currency: "INR",
          categoryId: catId("EXPENSE", "Food & Dining"),
          paymentMethod: "Credit Card",
          title: "Burma Burma Team Dinner",
          notes: "Celebration dinner",
          date: makeIsoDateInMonth(anchor, 0, 24, 21),
          isRecurring: false,
        },
        {
          type: "EXPENSE" as const,
          amount: 1450,
          currency: "INR",
          categoryId: catId("EXPENSE", "Groceries"),
          paymentMethod: "UPI",
          title: "Zepto Fresh Mart",
          notes: "Fruits and breakfast items",
          date: makeIsoDateInMonth(anchor, 0, 26, 9),
          isRecurring: false,
        },

        // 1 month ago
        {
          type: "INCOME" as const,
          amount: 118000,
          currency: "INR",
          categoryId: catId("INCOME", "Salary"),
          paymentMethod: "Bank Transfer",
          title: "Monthly Tech Salary",
          notes: "October payroll deposit",
          date: makeIsoDateInMonth(anchor, 1, 1, 9),
          isRecurring: true,
        },
        {
          type: "INCOME" as const,
          amount: 12000,
          currency: "INR",
          categoryId: catId("INCOME", "Freelance"),
          paymentMethod: "Bank Transfer",
          title: "Landing Page Prototype",
          notes: "Client milestone 1",
          date: makeIsoDateInMonth(anchor, 1, 17, 15),
          isRecurring: false,
        },
        {
          type: "EXPENSE" as const,
          amount: 24000,
          currency: "INR",
          categoryId: catId("EXPENSE", "Housing & Rent"),
          paymentMethod: "Bank Transfer",
          title: "Apartment Monthly Rent",
          notes: "October rent",
          date: makeIsoDateInMonth(anchor, 1, 2, 10),
          isRecurring: true,
        },
        {
          type: "EXPENSE" as const,
          amount: 6420,
          currency: "INR",
          categoryId: catId("EXPENSE", "Food & Dining"),
          paymentMethod: "UPI",
          title: "Restaurants & Cafes",
          notes: "October dining summary",
          date: makeIsoDateInMonth(anchor, 1, 11, 20),
          isRecurring: false,
        },
        {
          type: "EXPENSE" as const,
          amount: 7100,
          currency: "INR",
          categoryId: catId("EXPENSE", "Groceries"),
          paymentMethod: "Debit Card",
          title: "Monthly Supermarket Haul",
          notes: "Pantry and household supplies",
          date: makeIsoDateInMonth(anchor, 1, 14, 17),
          isRecurring: false,
        },
        {
          type: "EXPENSE" as const,
          amount: 3250,
          currency: "INR",
          categoryId: catId("EXPENSE", "Transport"),
          paymentMethod: "UPI",
          title: "Cab & Fuel Expenses",
          notes: "Commute & weekend travel",
          date: makeIsoDateInMonth(anchor, 1, 19, 12),
          isRecurring: false,
        },
        {
          type: "EXPENSE" as const,
          amount: 4950,
          currency: "INR",
          categoryId: catId("EXPENSE", "Shopping"),
          paymentMethod: "Credit Card",
          title: "Amazon Electronics & Books",
          notes: "USB-C dock and tech books",
          date: makeIsoDateInMonth(anchor, 1, 22, 16),
          isRecurring: false,
        },
        {
          type: "EXPENSE" as const,
          amount: 2900,
          currency: "INR",
          categoryId: catId("EXPENSE", "Utilities & Bills"),
          paymentMethod: "UPI",
          title: "Power, Fiber & Mobile",
          notes: "Monthly utility bundle",
          date: makeIsoDateInMonth(anchor, 1, 25, 11),
          isRecurring: true,
        },

        // 2 months ago
        {
          type: "INCOME" as const,
          amount: 112000,
          currency: "INR",
          categoryId: catId("INCOME", "Salary"),
          paymentMethod: "Bank Transfer",
          title: "Monthly Tech Salary",
          notes: "September payroll deposit",
          date: makeIsoDateInMonth(anchor, 2, 1, 9),
          isRecurring: true,
        },
        {
          type: "EXPENSE" as const,
          amount: 24000,
          currency: "INR",
          categoryId: catId("EXPENSE", "Housing & Rent"),
          paymentMethod: "Bank Transfer",
          title: "Apartment Monthly Rent",
          notes: "September rent",
          date: makeIsoDateInMonth(anchor, 2, 2, 10),
          isRecurring: true,
        },
        {
          type: "EXPENSE" as const,
          amount: 5800,
          currency: "INR",
          categoryId: catId("EXPENSE", "Food & Dining"),
          paymentMethod: "UPI",
          title: "Cafes & Takeout",
          notes: "September dining",
          date: makeIsoDateInMonth(anchor, 2, 10, 19),
          isRecurring: false,
        },
        {
          type: "EXPENSE" as const,
          amount: 6200,
          currency: "INR",
          categoryId: catId("EXPENSE", "Groceries"),
          paymentMethod: "UPI",
          title: "Monthly Groceries",
          notes: "Essentials",
          date: makeIsoDateInMonth(anchor, 2, 15, 17),
          isRecurring: false,
        },
        {
          type: "EXPENSE" as const,
          amount: 4100,
          currency: "INR",
          categoryId: catId("EXPENSE", "Health & Fitness"),
          paymentMethod: "Credit Card",
          title: "Annual Dental & Lab Checkup",
          notes: "Preventive checkup",
          date: makeIsoDateInMonth(anchor, 2, 20, 10),
          isRecurring: false,
        },
        {
          type: "EXPENSE" as const,
          amount: 2700,
          currency: "INR",
          categoryId: catId("EXPENSE", "Entertainment"),
          paymentMethod: "Debit Card",
          title: "Concert & Weekend Outing",
          notes: "Live music show",
          date: makeIsoDateInMonth(anchor, 2, 24, 20),
          isRecurring: false,
        },
      ];

      await tx.transaction.createMany({
        data: sampleTransactions.map((t) => ({
          ...t,
          userId,
          amount: toMinorUnits(t.amount),
        })),
      });
      insertedTransactions = sampleTransactions.length;
    }

    // Upsert monthly budgets for current month and previous 2 months
    const monthConfigs = [
      { monthsAgo: 0, totalBudget: 62000 },
      { monthsAgo: 1, totalBudget: 60000 },
      { monthsAgo: 2, totalBudget: 58000 },
    ];

    for (const cfg of monthConfigs) {
      const mDate = new Date(anchor.getFullYear(), anchor.getMonth() - cfg.monthsAgo, 1);
      const monthKey = getMonthKey(mDate);

      const budget = await tx.monthlyBudget.upsert({
        where: { userId_month: { userId, month: monthKey } },
        update: reset ? { totalBudget: toMinorUnits(cfg.totalBudget) } : {},
        create: {
          userId,
          month: monthKey,
          totalBudget: toMinorUnits(cfg.totalBudget),
        },
      });

      const expenseCats = DEFAULT_CATEGORIES.filter(
        (c) => c.type === "EXPENSE" && c.monthlyBudget !== null
      );
      for (const c of expenseCats) {
        const id = catId("EXPENSE", c.name);
        await tx.categoryBudget.upsert({
          where: {
            monthlyBudgetId_categoryId: {
              monthlyBudgetId: budget.id,
              categoryId: id,
            },
          },
          update: reset ? { limitAmount: toMinorUnits(c.monthlyBudget!) } : {},
          create: {
            monthlyBudgetId: budget.id,
            categoryId: id,
            limitAmount: toMinorUnits(c.monthlyBudget!),
          },
        });
      }
    }

    return {
      categoriesCount: catMap.size,
      insertedTransactions,
    };
  },
  { timeout: 30000, maxWait: 10000 }
  );
}

export async function resetToFreshDatabase(
  prisma: PrismaClient,
  userId: string
) {
  return prisma.$transaction(
    async (tx) => {
      await tx.categoryBudget.deleteMany({
        where: { monthlyBudget: { userId } },
      });
      await tx.monthlyBudget.deleteMany({ where: { userId } });
      await tx.transaction.deleteMany({ where: { userId } });
      await tx.category.deleteMany({ where: { userId } });
      const catMap = await ensureDefaultCategories(tx, userId);
      return {
        categoriesCount: catMap.size,
        insertedTransactions: 0,
      };
    },
    { timeout: 30000, maxWait: 10000 }
  );
}
