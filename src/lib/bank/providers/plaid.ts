import type {
  BankExternalAccount,
  BankExternalTransaction,
  BankInstitution,
  BankProviderAdapter,
  BankSyncResult,
} from "@/lib/bank/types";

const PLAID_BASE_URLS: Record<string, string> = {
  sandbox: "https://sandbox.plaid.com",
  development: "https://development.plaid.com",
  production: "https://production.plaid.com",
};

export class PlaidBankAdapter implements BankProviderAdapter {
  readonly id = "plaid" as const;
  readonly displayName = "Plaid (Global)";

  private getBaseUrl(): string {
    const env = process.env.PLAID_ENV || "sandbox";
    return PLAID_BASE_URLS[env] || PLAID_BASE_URLS.sandbox;
  }

  isLiveConfigured(): boolean {
    return Boolean(
      process.env.PLAID_CLIENT_ID?.trim() && process.env.PLAID_SECRET?.trim()
    );
  }

  listInstitutions(): BankInstitution[] {
    return [
      {
        id: "ins_109508",
        name: "First Platypus Bank (Plaid Sandbox)",
        country: "US",
        provider: "plaid",
        badge: this.isLiveConfigured() ? "Plaid Sandbox" : "Sandbox Mode",
      },
      {
        id: "ins_109509",
        name: "Tartan Bank (Plaid Sandbox)",
        country: "US",
        provider: "plaid",
        badge: this.isLiveConfigured() ? "Plaid Sandbox" : "Sandbox Mode",
      },
    ];
  }

  private async plaidRequest<T>(path: string, payload: Record<string, unknown>): Promise<T> {
    const res = await fetch(`${this.getBaseUrl()}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: process.env.PLAID_CLIENT_ID,
        secret: process.env.PLAID_SECRET,
        ...payload,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Plaid API error (${res.status}): ${text}`);
    }
    return (await res.json()) as T;
  }

  async createSandboxPublicToken(institutionId: string): Promise<string> {
    const data = await this.plaidRequest<{ public_token: string }>(
      "/sandbox/public_token/create",
      {
        institution_id: institutionId,
        initial_products: ["transactions"],
      }
    );
    return data.public_token;
  }

  async exchangeToken(input: {
    institutionId: string;
    institutionName: string;
    publicToken?: string;
    userId: string;
  }) {
    if (!this.isLiveConfigured()) {
      throw new Error(
        "Plaid credentials (PLAID_CLIENT_ID / PLAID_SECRET) are not configured. Use Sandbox Simulator or set Plaid keys."
      );
    }

    const publicToken =
      input.publicToken ||
      (await this.createSandboxPublicToken(input.institutionId));

    const exchange = await this.plaidRequest<{
      access_token: string;
      item_id: string;
    }>("/item/public_token/exchange", { public_token: publicToken });

    const acctRes = await this.plaidRequest<{
      accounts: Array<{
        account_id: string;
        name: string;
        mask: string | null;
        type: string;
        balances: { current: number | null; iso_currency_code: string | null };
      }>;
    }>("/accounts/get", { access_token: exchange.access_token });

    const accounts: BankExternalAccount[] = acctRes.accounts.map((a) => ({
      externalAccountId: a.account_id,
      name: a.name,
      mask: a.mask || "0000",
      type:
        a.type === "credit"
          ? "credit"
          : a.type === "depository"
            ? "checking"
            : "savings",
      currency: a.balances.iso_currency_code || "USD",
      currentBalance: a.balances.current ?? 0,
    }));

    return {
      accessToken: exchange.access_token,
      consentId: exchange.item_id,
      consentExpiresAt: new Date(Date.now() + 90 * 86_400_000),
      accounts,
    };
  }

  async syncTransactions(
    accessToken: string,
    cursor: string | null
  ): Promise<BankSyncResult> {
    if (!this.isLiveConfigured()) {
      return { accounts: [], transactions: [], nextCursor: cursor || "" };
    }

    const data = await this.plaidRequest<{
      added: Array<{
        transaction_id: string;
        account_id: string;
        name: string;
        merchant_name: string | null;
        amount: number;
        date: string;
        personal_finance_category?: { primary?: string };
      }>;
      accounts: Array<{
        account_id: string;
        name: string;
        mask: string | null;
        type: string;
        balances: { current: number | null; iso_currency_code: string | null };
      }>;
      next_cursor: string;
    }>("/transactions/sync", {
      access_token: accessToken,
      ...(cursor ? { cursor } : {}),
    });

    const transactions: BankExternalTransaction[] = data.added.map((t) => ({
      externalId: `plaid_${t.transaction_id}`,
      externalAccountId: t.account_id,
      title: t.merchant_name || t.name,
      merchant: t.merchant_name || t.name,
      amount: Math.abs(t.amount),
      type: t.amount < 0 ? "income" : "expense",
      date: t.date,
      paymentMethod: "Card",
      rawCategory: t.personal_finance_category?.primary,
    }));

    const accounts: BankExternalAccount[] = data.accounts.map((a) => ({
      externalAccountId: a.account_id,
      name: a.name,
      mask: a.mask || "0000",
      type: a.type === "credit" ? "credit" : "checking",
      currency: a.balances.iso_currency_code || "USD",
      currentBalance: a.balances.current ?? 0,
    }));

    return {
      accounts,
      transactions,
      nextCursor: data.next_cursor,
    };
  }

  async disconnect(accessToken: string): Promise<void> {
    if (!this.isLiveConfigured()) return;
    await this.plaidRequest("/item/remove", { access_token: accessToken }).catch(
      (err) => console.warn("[Plaid] Failed item/remove:", err)
    );
  }
}
