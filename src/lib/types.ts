import type { CurrencyCode, TransactionTypeValue } from "./constants";

export interface CategoryDTO {
  id: string;
  name: string;
  type: TransactionTypeValue;
  color: string;
  icon: string;
  monthlyBudget: number | null;
  monthlyBudgetMinor: number | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    transactions: number;
  };
}

export interface TransactionDTO {
  id: string;
  type: TransactionTypeValue;
  amount: number;
  amountMinor: number;
  currency: CurrencyCode;
  categoryId: string;
  category: {
    id: string;
    name: string;
    type: TransactionTypeValue;
    color: string;
    icon: string;
  };
  paymentMethod: string;
  title: string;
  notes: string | null;
  receiptImage: string | null;
  date: string;
  isRecurring: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  amount: number;
  amountMinor: number;
  percentage: number;
  budgetLimit: number | null;
  budgetUsagePercent: number | null;
}

export interface PaymentMethodBreakdownItem {
  method: string;
  amount: number;
  amountMinor: number;
  count: number;
  percentage: number;
}

export interface DailyTrendItem {
  date: string;
  label: string;
  expenses: number;
  income: number;
}

export interface MonthlyTrendItem {
  month: string;
  label: string;
  income: number;
  expenses: number;
  net: number;
}

export interface SummaryDTO {
  month: string;
  baseCurrency: CurrencyCode;
  mixedCurrencies: boolean;
  transactionCount: number;
  totalIncome: number;
  totalIncomeMinor: number;
  totalExpenses: number;
  totalExpensesMinor: number;
  netBalance: number;
  netBalanceMinor: number;
  savingsRate: number | null;
  budgetLimit: number;
  budgetLimitMinor: number;
  budgetRemaining: number;
  budgetRemainingMinor: number;
  budgetUsagePercent: number;
  budgetStatus: "ok" | "warning" | "exceeded" | "unset";
  breakdownType: TransactionTypeValue;
  categoryBreakdown: CategoryBreakdownItem[];
  paymentMethodBreakdown: PaymentMethodBreakdownItem[];
  dailyTrend: DailyTrendItem[];
  monthlyTrend: MonthlyTrendItem[];
}

export interface BudgetCategoryItem {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  limitAmount: number;
  limitAmountMinor: number;
  spent: number;
  spentMinor: number;
  remaining: number;
  usagePercent: number;
  status: "ok" | "warning" | "exceeded" | "unset";
}

export interface BudgetResponseDTO {
  month: string;
  isConfigured: boolean;
  totalBudget: number;
  totalBudgetMinor: number;
  totalSpent: number;
  totalSpentMinor: number;
  remaining: number;
  usagePercent: number;
  status: "ok" | "warning" | "exceeded" | "unset";
  categories: BudgetCategoryItem[];
}

export interface TransactionFilters {
  month: string; // YYYY-MM or "ALL"
  type: "ALL" | TransactionTypeValue;
  categoryId: string; // "ALL" or category id
  paymentMethod: string; // "ALL" or payment method
  search: string;
  sortBy: "date" | "amount" | "title";
  sortOrder: "desc" | "asc";
}
