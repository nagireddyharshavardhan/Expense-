import { z } from "zod";
import {
  CATEGORY_ICON_OPTIONS,
  CURRENCIES,
  PAYMENT_METHODS,
  TRANSACTION_TYPES,
} from "./constants";

const monthRegex = /^\d{4}-(0[1-9]|1[0-2])$/;
const hexColorRegex = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/;

export const monthSchema = z
  .string()
  .regex(monthRegex, "Month must be in YYYY-MM format");

export const transactionCreateSchema = z.object({
  type: z.enum(TRANSACTION_TYPES),
  amount: z
    .number({ message: "Amount must be a number" })
    .finite()
    .positive("Amount must be greater than zero")
    .max(1_000_000_000, "Amount is too large"),
  currency: z.enum(CURRENCIES).default("INR"),
  categoryId: z.string().trim().min(1, "Category is required"),
  paymentMethod: z.enum(PAYMENT_METHODS),
  title: z
    .string()
    .trim()
    .min(1, "Title or merchant is required")
    .max(120, "Title must be at most 120 characters"),
  notes: z
    .string()
    .trim()
    .max(500, "Notes must be at most 500 characters")
    .optional()
    .nullable(),
  receiptImage: z
    .string()
    .max(700_000, "Receipt image is too large (max ~500 KB)")
    .refine(
      (val) => /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(val),
      "Receipt must be a valid JPEG, PNG, or WebP image"
    )
    .optional()
    .nullable(),
  date: z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
    message: "Valid ISO date is required",
  }),
  isRecurring: z.boolean().optional().default(false),
});

export const transactionUpdateSchema = transactionCreateSchema.partial();

export const categoryCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Category name is required")
    .max(50, "Category name must be at most 50 characters"),
  type: z.enum(TRANSACTION_TYPES),
  color: z.string().regex(hexColorRegex, "Color must be a valid hex code"),
  icon: z
    .string()
    .trim()
    .min(1)
    .refine(
      (v) => (CATEGORY_ICON_OPTIONS as readonly string[]).includes(v),
      "Invalid icon selection"
    )
    .default("Wallet"),
  monthlyBudget: z
    .number()
    .finite()
    .nonnegative("Budget cannot be negative")
    .max(1_000_000_000)
    .optional()
    .nullable(),
});

export const categoryUpdateSchema = categoryCreateSchema.partial();

export const budgetUpsertSchema = z.object({
  month: monthSchema,
  totalBudget: z
    .number()
    .finite()
    .nonnegative("Total budget cannot be negative")
    .max(1_000_000_000),
  categoryBudgets: z
    .array(
      z.object({
        categoryId: z.string().trim().min(1),
        limitAmount: z
          .number()
          .finite()
          .nonnegative("Category budget cannot be negative")
          .max(1_000_000_000),
      })
    )
    .optional()
    .default([]),
});
