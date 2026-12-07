export type SupportedCurrency = "INR" | "USD" | "EUR" | "GBP";
export type SupportedDateFormat = "DD/MM/YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD";

export const CURRENCY_CONFIG: Record<
  SupportedCurrency,
  { symbol: string; locale: string; label: string }
> = {
  INR: { symbol: "₹", locale: "en-IN", label: "Indian Rupee (₹)" },
  USD: { symbol: "$", locale: "en-US", label: "US Dollar ($)" },
  EUR: { symbol: "€", locale: "de-DE", label: "Euro (€)" },
  GBP: { symbol: "£", locale: "en-GB", label: "British Pound (£)" },
};

export function formatCurrency(
  amount: number | string,
  currency: string = "INR"
): string {
  const num = typeof amount === "string" ? Number(amount) : amount;
  const safeNum = Number.isFinite(num) ? num : 0;
  const code = (
    currency in CURRENCY_CONFIG ? currency : "INR"
  ) as SupportedCurrency;
  const cfg = CURRENCY_CONFIG[code];

  return new Intl.NumberFormat(cfg.locale, {
    style: "currency",
    currency: code,
    maximumFractionDigits: safeNum % 1 === 0 ? 0 : 2,
  }).format(safeNum);
}

export function formatDateValue(
  dateInput: Date | string,
  format: string = "DD/MM/YYYY"
): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = String(d.getFullYear());

  if (format === "MM/DD/YYYY") return `${mm}/${dd}/${yyyy}`;
  if (format === "YYYY-MM-DD") return `${yyyy}-${mm}-${dd}`;
  return `${dd}/${mm}/${yyyy}`;
}

export function getMonthKey(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  return `${yyyy}-${mm}`;
}

export function getWeekKey(date: Date = new Date()): string {
  const tmp = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  );
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export interface DefaultCategorySeed {
  name: string;
  type: "expense" | "income";
  color: string;
  icon: string;
}

export const DEFAULT_CATEGORIES: DefaultCategorySeed[] = [
  { name: "Food & Dining", type: "expense", color: "#f97316", icon: "utensils" },
  { name: "Groceries", type: "expense", color: "#22c55e", icon: "shopping-basket" },
  { name: "Transport", type: "expense", color: "#3b82f6", icon: "car" },
  { name: "Rent & Housing", type: "expense", color: "#8b5cf6", icon: "home" },
  { name: "Utilities & Bills", type: "expense", color: "#eab308", icon: "zap" },
  { name: "Shopping", type: "expense", color: "#ec4899", icon: "shopping-bag" },
  { name: "Subscriptions", type: "expense", color: "#6366f1", icon: "repeat" },
  { name: "Healthcare", type: "expense", color: "#ef4444", icon: "heart-pulse" },
  { name: "Entertainment", type: "expense", color: "#06b6d4", icon: "film" },
  { name: "Travel", type: "expense", color: "#14b8a6", icon: "plane" },
  { name: "Education", type: "expense", color: "#0ea5e9", icon: "graduation-cap" },
  { name: "Other Expense", type: "expense", color: "#64748b", icon: "tag" },
  { name: "Salary", type: "income", color: "#10b981", icon: "briefcase" },
  { name: "Freelance", type: "income", color: "#06b6d4", icon: "laptop" },
  { name: "Investments", type: "income", color: "#6366f1", icon: "trending-up" },
  { name: "Refunds & Cashback", type: "income", color: "#f59e0b", icon: "rotate-ccw" },
  { name: "Other Income", type: "income", color: "#64748b", icon: "wallet" },
];

export const PAYMENT_METHODS = [
  "UPI",
  "Card",
  "Bank Transfer",
  "NetBanking",
  "Cash",
  "Wallet",
  "Other",
] as const;
