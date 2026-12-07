import crypto from "node:crypto";
import type {
  BankExternalAccount,
  BankExternalTransaction,
  BankInstitution,
  BankProviderAdapter,
  BankSyncResult,
} from "@/lib/bank/types";

const MOCK_INSTITUTIONS: BankInstitution[] = [
  {
    id: "hdfc_sandbox",
    name: "HDFC Bank (Sandbox)",
    country: "IN",
    provider: "mock",
    badge: "Sandbox AA",
  },
  {
    id: "icici_sandbox",
    name: "ICICI Bank (Sandbox)",
    country: "IN",
    provider: "mock",
    badge: "Sandbox AA",
  },
  {
    id: "sbi_sandbox",
    name: "State Bank of India (Sandbox)",
    country: "IN",
    provider: "mock",
    badge: "Sandbox AA",
  },
  {
    id: "axis_sandbox",
    name: "Axis Bank (Sandbox)",
    country: "IN",
    provider: "mock",
    badge: "Sandbox AA",
  },
  {
    id: "chase_sandbox",
    name: "Chase Bank (Sandbox)",
    country: "US",
    provider: "mock",
    badge: "Sandbox Plaid",
  },
];

export class MockBankAdapter implements BankProviderAdapter {
  readonly id = "mock" as const;
  readonly displayName = "Sandbox Bank Simulator";

  isLiveConfigured(): boolean {
    return true;
  }

  listInstitutions(): BankInstitution[] {
    return MOCK_INSTITUTIONS;
  }

  async exchangeToken(input: {
    institutionId: string;
    institutionName: string;
    userId: string;
  }) {
    const mask = String(
      (Math.abs(
        crypto
          .createHash("sha256")
          .update(`${input.userId}:${input.institutionId}`)
          .digest()
          .readUInt16BE(0)
      ) %
        8999) +
        1000
    );

    const isUS = input.institutionId.includes("chase");
    const accounts: BankExternalAccount[] = [
      {
        externalAccountId: `${input.institutionId}_acc_${mask}`,
        name: `${input.institutionName.replace(" (Sandbox)", "")} Primary`,
        mask,
        type: isUS ? "checking" : "savings",
        currency: isUS ? "USD" : "INR",
        currentBalance: isUS ? 4820.5 : 164500,
      },
    ];

    return {
      accessToken: `mock_tok_${input.institutionId}_${crypto.randomUUID()}`,
      consentId: `consent_${crypto.randomUUID().slice(0, 12)}`,
      consentExpiresAt: new Date(Date.now() + 90 * 86_400_000),
      accounts,
    };
  }

  async syncTransactions(
    accessToken: string,
    cursor: string | null
  ): Promise<BankSyncResult> {
    const today = new Date();
    const fmtDate = (daysAgo: number) => {
      const d = new Date(today);
      d.setDate(d.getDate() - daysAgo);
      return d.toISOString().slice(0, 10);
    };

    const isUS = accessToken.includes("chase");
    const instPrefix = accessToken.split("_")[2] || "sandbox";
    const acctId = `${instPrefix}_acc_primary`;

    if (!cursor) {
      const batch1: BankExternalTransaction[] = [
        {
          externalId: `mock_${instPrefix}_tx_001`,
          externalAccountId: acctId,
          title: isUS ? "Whole Foods Market" : "Blinkit Instant Groceries",
          merchant: isUS ? "Whole Foods" : "Blinkit",
          amount: isUS ? 68.4 : 1245,
          type: "expense",
          date: fmtDate(1),
          paymentMethod: isUS ? "Card" : "UPI",
          rawCategory: "Groceries",
        },
        {
          externalId: `mock_${instPrefix}_tx_002`,
          externalAccountId: acctId,
          title: isUS ? "Starbucks Reserve" : "Blue Tokai Coffee Roasters",
          merchant: isUS ? "Starbucks" : "Blue Tokai",
          amount: isUS ? 12.75 : 460,
          type: "expense",
          date: fmtDate(2),
          paymentMethod: "Card",
          rawCategory: "Food & Dining",
        },
        {
          externalId: `mock_${instPrefix}_tx_003`,
          externalAccountId: acctId,
          title: isUS ? "Uber City Ride" : "Uber Auto & Cab",
          merchant: "Uber",
          amount: isUS ? 24.5 : 340,
          type: "expense",
          date: fmtDate(3),
          paymentMethod: isUS ? "Card" : "UPI",
          rawCategory: "Transport",
        },
        {
          externalId: `mock_${instPrefix}_tx_004`,
          externalAccountId: acctId,
          title: "Dividend & Interest Credit",
          merchant: "Bank Interest",
          amount: isUS ? 145 : 2850,
          type: "income",
          date: fmtDate(4),
          paymentMethod: "Bank Transfer",
          rawCategory: "Investments",
        },
      ];

      return {
        accounts: [
          {
            externalAccountId: acctId,
            name: "Synced Primary Account",
            mask: "4821",
            type: isUS ? "checking" : "savings",
            currency: isUS ? "USD" : "INR",
            currentBalance: isUS ? 4714.85 : 162455,
          },
        ],
        transactions: batch1,
        nextCursor: "cursor_v1_synced",
      };
    }

    if (cursor === "cursor_v1_synced") {
      // Second manual sync fetches one new incremental item plus one repeat to demonstrate duplicate skip
      return {
        accounts: [],
        transactions: [
          {
            externalId: `mock_${instPrefix}_tx_001`,
            externalAccountId: acctId,
            title: isUS ? "Whole Foods Market" : "Blinkit Instant Groceries",
            merchant: isUS ? "Whole Foods" : "Blinkit",
            amount: isUS ? 68.4 : 1245,
            type: "expense",
            date: fmtDate(1),
            paymentMethod: isUS ? "Card" : "UPI",
            rawCategory: "Groceries",
          },
          {
            externalId: `mock_${instPrefix}_tx_005_${today.toISOString().slice(0, 10)}`,
            externalAccountId: acctId,
            title: isUS ? "Spotify Premium" : "Spotify Duo Plan",
            merchant: "Spotify",
            amount: isUS ? 11.99 : 149,
            type: "expense",
            date: fmtDate(0),
            paymentMethod: "Card",
            rawCategory: "Subscriptions",
          },
        ],
        nextCursor: "cursor_v2_synced",
      };
    }

    return {
      accounts: [],
      transactions: [],
      nextCursor: cursor,
    };
  }

  async disconnect(): Promise<void> {
    return;
  }
}
