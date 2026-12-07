import { describe, it, expect } from "vitest";
import { encryptSecret, decryptSecret, maskIdentifier } from "@/lib/crypto";
import {
  formatCurrency,
  formatDateValue,
  getMonthKey,
  getWeekKey,
} from "@/lib/format";
import {
  escapeCsvCell,
  isLikelyDuplicate,
  parseTransactionsCsv,
} from "@/lib/csv";
import {
  bankConnectSchema,
  createGoalSchema,
  createTransactionSchema,
} from "@/lib/validation";
import {
  buildFallbackAssistantReply,
  type SanitizedFinancialContext,
} from "@/lib/ai/context";
import { MockBankAdapter } from "@/lib/bank/providers/mock";

describe("Crypto helpers", () => {
  it("encrypts and decrypts bank access tokens round-trip", () => {
    const secret = "access-sandbox-123456-abcdef";
    const cipher = encryptSecret(secret);
    expect(cipher).not.toContain(secret);
    expect(cipher.split(".")).toHaveLength(3);
    expect(decryptSecret(cipher)).toBe(secret);
  });

  it("rejects tampered ciphertext", () => {
    const cipher = encryptSecret("sensitive-token");
    const tampered = cipher.slice(0, -2) + "xx";
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it("masks identifiers safely", () => {
    expect(maskIdentifier("1234567890", 4)).toBe("••••7890");
  });
});

describe("Formatting utilities", () => {
  it("formats INR, USD, EUR, GBP properly", () => {
    expect(formatCurrency(60000, "INR")).toContain("₹");
    expect(formatCurrency(1250.5, "USD")).toContain("$");
    expect(formatCurrency(500, "EUR")).toContain("€");
    expect(formatCurrency(500, "GBP")).toContain("£");
  });

  it("formats dates according to user preference", () => {
    const d = new Date("2026-11-05T12:00:00Z");
    expect(formatDateValue(d, "DD/MM/YYYY")).toBe("05/11/2026");
    expect(formatDateValue(d, "MM/DD/YYYY")).toBe("11/05/2026");
    expect(formatDateValue(d, "YYYY-MM-DD")).toBe("2026-11-05");
  });

  it("computes month and week keys", () => {
    expect(getMonthKey(new Date("2026-11-05T00:00:00Z"))).toBe("2026-11");
    expect(getWeekKey(new Date("2026-11-05T00:00:00Z"))).toMatch(/^2026-W\d{2}$/);
  });
});

describe("CSV parser & duplicate detection", () => {
  it("parses CSV statements with quoted fields", () => {
    const csv = [
      "Date,Title,Amount,Type,Category",
      '2026-11-28,"Swiggy, Dinner Order",640,expense,Food & Dining',
      "2026-11-29,Salary Credit,95000,income,Salary",
    ].join("\n");

    const rows = parseTransactionsCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0].title).toBe("Swiggy, Dinner Order");
    expect(rows[0].amount).toBe(640);
    expect(rows[1].type).toBe("income");
  });

  it("escapes CSV cells containing commas or quotes", () => {
    expect(escapeCsvCell('Coffee, "Hot"')).toBe('"Coffee, ""Hot"""');
  });

  it("detects near-date duplicate transactions", () => {
    const existing = [
      { id: "1", title: "Swiggy Dinner", amount: 640, date: "2026-11-28" },
    ];
    expect(
      isLikelyDuplicate(
        { title: "Swiggy Dinner Order", amount: 640, date: "2026-11-29" },
        existing
      )
    ).toBe(true);

    expect(
      isLikelyDuplicate(
        { title: "Swiggy Dinner", amount: 850, date: "2026-11-28" },
        existing
      )
    ).toBe(false);
  });
});

describe("Zod validation schemas", () => {
  it("rejects negative transaction amounts", () => {
    const res = createTransactionSchema.safeParse({
      title: "Test",
      amount: -10,
      type: "expense",
      date: "2026-11-29",
    });
    expect(res.success).toBe(false);
  });

  it("validates savings goals and bank consent", () => {
    expect(
      createGoalSchema.safeParse({ title: "Laptop", targetAmount: 60000 }).success
    ).toBe(true);
    expect(
      bankConnectSchema.safeParse({
        provider: "mock",
        institutionId: "hdfc_sandbox",
        institutionName: "HDFC",
        consentAccepted: false,
      }).success
    ).toBe(false);
  });
});

describe("AI fallback & Bank Mock Adapter", () => {
  const baseCtx: SanitizedFinancialContext = {
    currency: "INR",
    currentMonth: "2026-11",
    previousMonth: "2026-10",
    currentMonthIncome: 95000,
    currentMonthExpense: 38000,
    previousMonthIncome: 95000,
    previousMonthExpense: 32000,
    savingsRatePercent: 60,
    topCategories: [
      { name: "Rent & Housing", currentAmount: 24000, previousAmount: 24000, changePercent: 0 },
    ],
    budgets: [],
    goals: [
      {
        title: "Laptop",
        currentAmount: 36000,
        targetAmount: 60000,
        remaining: 24000,
        targetDate: "2026-12-31",
        suggestedMonthlySaving: 12000,
      },
    ],
    recentTransactions: [
      { date: "2026-11-28", title: "Lunch", category: "Food & Dining", type: "expense", amount: 250 },
    ],
    availableCategories: [
      { id: "cat_food", name: "Food & Dining", type: "expense" },
      { id: "cat_other", name: "Other Expense", type: "expense" },
    ],
  };

  it("proposes a transaction from natural language", () => {
    const res = buildFallbackAssistantReply("I spent 250 on lunch today", baseCtx);
    expect(res.proposedTransaction).toBeDefined();
    expect(res.proposedTransaction?.amount).toBe(250);
    expect(res.proposedTransaction?.categoryId).toBe("cat_food");
  });

  it("handles empty transaction history gracefully", () => {
    const emptyCtx = { ...baseCtx, recentTransactions: [] };
    const res = buildFallbackAssistantReply("Why did I spend more?", emptyCtx);
    expect(res.text).toContain("don't have any transactions");
  });

  it("syncs mock bank transactions incrementally", async () => {
    const adapter = new MockBankAdapter();
    const exchanged = await adapter.exchangeToken({
      institutionId: "hdfc_sandbox",
      institutionName: "HDFC Bank (Sandbox)",
      userId: "user_1",
    });
    const first = await adapter.syncTransactions(exchanged.accessToken, null);
    expect(first.transactions.length).toBeGreaterThan(0);
    const second = await adapter.syncTransactions(exchanged.accessToken, first.nextCursor);
    expect(second.transactions.length).toBeGreaterThan(0);
  });
});
