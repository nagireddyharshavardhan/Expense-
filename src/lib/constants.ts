export const CURRENCIES = ["INR", "USD", "EUR", "GBP"] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];

export const CURRENCY_META: Record<
  CurrencyCode,
  { symbol: string; label: string; locale: string; rateToINR: number }
> = {
  INR: { symbol: "₹", label: "Indian Rupee (INR)", locale: "en-IN", rateToINR: 1 },
  USD: { symbol: "$", label: "US Dollar (USD)", locale: "en-US", rateToINR: 84 },
  EUR: { symbol: "€", label: "Euro (EUR)", locale: "de-DE", rateToINR: 91 },
  GBP: { symbol: "£", label: "British Pound (GBP)", locale: "en-GB", rateToINR: 106 },
};

export const PAYMENT_METHODS = [
  "UPI",
  "Cash",
  "Credit Card",
  "Debit Card",
  "Bank Transfer",
  "Other",
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const TRANSACTION_TYPES = ["EXPENSE", "INCOME"] as const;
export type TransactionTypeValue = (typeof TRANSACTION_TYPES)[number];

export const CATEGORY_ICON_OPTIONS = [
  "Utensils",
  "ShoppingCart",
  "Car",
  "Home",
  "Zap",
  "ShoppingBag",
  "Film",
  "HeartPulse",
  "Plane",
  "GraduationCap",
  "Briefcase",
  "Laptop",
  "TrendingUp",
  "Gift",
  "Coffee",
  "Smartphone",
  "Wallet",
  "Coins",
] as const;
export type CategoryIconName = (typeof CATEGORY_ICON_OPTIONS)[number];

export const CATEGORY_COLOR_OPTIONS = [
  "#10b981",
  "#059669",
  "#0ea5e9",
  "#3b82f6",
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#f43f5e",
  "#f97316",
  "#f59e0b",
  "#14b8a6",
  "#64748b",
] as const;
