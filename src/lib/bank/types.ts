export type BankProviderId = "mock" | "plaid" | "india_aa";

export interface BankInstitution {
  id: string;
  name: string;
  country: string;
  provider: BankProviderId;
  badge: string;
}

export interface BankExternalAccount {
  externalAccountId: string;
  name: string;
  mask: string;
  type: "checking" | "savings" | "credit";
  currency: string;
  currentBalance: number;
}

export interface BankExternalTransaction {
  externalId: string;
  externalAccountId: string;
  title: string;
  merchant: string;
  amount: number;
  type: "expense" | "income";
  date: string; // YYYY-MM-DD
  paymentMethod: string;
  rawCategory?: string;
}

export interface BankSyncResult {
  accounts: BankExternalAccount[];
  transactions: BankExternalTransaction[];
  nextCursor: string;
}

export interface BankProviderAdapter {
  readonly id: BankProviderId;
  readonly displayName: string;
  isLiveConfigured(): boolean;
  listInstitutions(): BankInstitution[];
  exchangeToken(input: {
    institutionId: string;
    institutionName: string;
    publicToken?: string;
    userId: string;
  }): Promise<{
    accessToken: string;
    consentId: string;
    consentExpiresAt: Date;
    accounts: BankExternalAccount[];
  }>;
  syncTransactions(
    accessToken: string,
    cursor: string | null
  ): Promise<BankSyncResult>;
  disconnect(accessToken: string): Promise<void>;
}
