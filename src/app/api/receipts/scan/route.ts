import { NextRequest, NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { requireApiUser } from "@/lib/session";
import { getPrisma } from "@/lib/prisma";
import { storePrivateFile } from "@/lib/storage";
import { getGeminiModel } from "@/lib/ai/model";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";

const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const receiptExtractionSchema = z.object({
  readable: z.boolean(),
  unreadableReason: z.string().optional().nullable(),
  merchant: z.string().min(1).max(140),
  date: z.string().describe("YYYY-MM-DD"),
  totalAmount: z.number().nonnegative(),
  tax: z.number().nonnegative().nullable().optional(),
  currency: z.string().default("INR"),
  suggestedCategory: z.string().default("Other Expense"),
  paymentMethod: z.string().default("UPI"),
  lineItems: z
    .array(
      z.object({
        name: z.string(),
        quantity: z.number().optional().default(1),
        price: z.number().nonnegative(),
      })
    )
    .default([]),
  confidence: z.number().min(0).max(1).default(0.85),
});

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse) return errorResponse;

  const rl = await checkRateLimit({
    key: `receipt-scan:${user.id}`,
    limit: 20,
    windowSeconds: 60,
  });
  if (!rl.allowed) return rateLimitExceededResponse(rl, 20);

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a receipt image or PDF file." },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        {
          error:
            "Unsupported file type. Upload a JPG, PNG, WebP image, or PDF receipt.",
        },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "File size must be between 1 byte and 8 MB." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const storageKey = await storePrivateFile(
      user.id,
      "receipts",
      file.name || "receipt.jpg",
      buffer,
      file.type
    );

    const prisma = getPrisma();
    const categories = await prisma.category.findMany({
      where: { userId: user.id, type: "expense" },
      select: { id: true, name: true },
    });
    const categoryNames = categories.map((c) => c.name);

    const model = getGeminiModel();
    if (model) {
      try {
        const { output } = await generateText({
          model,
          output: Output.object({ schema: receiptExtractionSchema }),
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: `Extract structured receipt data from this bill/receipt.
If the image is completely blurry, blank, or not a receipt, set readable=false and explain why in unreadableReason.
Choose suggestedCategory from: ${categoryNames.join(", ") || "Food & Dining, Groceries, Shopping, Utilities & Bills, Healthcare, Other Expense"}.
Default currency to ${user.currency} if unclear. Format date as YYYY-MM-DD (today is ${new Date().toISOString().slice(0, 10)} if missing).`,
                },
                {
                  type: "file",
                  data: buffer,
                  mediaType: file.type,
                },
              ],
            },
          ],
        });

        if (output) {
          if (!output.readable) {
            return NextResponse.json(
              {
                error:
                  output.unreadableReason ||
                  "Receipt appears blurry or unreadable. Please retake a clearer photo.",
                receiptUrl: storageKey,
              },
              { status: 422 }
            );
          }

          const matchedCategory =
            categories.find(
              (c) =>
                c.name.toLowerCase() === output.suggestedCategory.toLowerCase()
            ) ?? categories.find((c) => c.name.toLowerCase().includes("other"));

          return NextResponse.json({
            receiptUrl: storageKey,
            extracted: {
              ...output,
              suggestedCategoryId: matchedCategory?.id ?? null,
              suggestedCategory: matchedCategory?.name ?? output.suggestedCategory,
            },
            mode: "ai",
          });
        }
      } catch (aiErr) {
        console.warn("[Receipt Scan] AI extraction failed, using fallback:", aiErr);
      }
    }

    // Fallback extraction if AI key/credits unavailable
    const fallbackCat =
      categories.find((c) => c.name === "Groceries") ?? categories[0];
    const cleanName = file.name
      .replace(/\.[^.]+$/, "")
      .replace(/[_-]+/g, " ")
      .trim();

    return NextResponse.json({
      receiptUrl: storageKey,
      extracted: {
        readable: true,
        merchant: cleanName && cleanName.length > 2 ? cleanName : "Scanned Receipt",
        date: new Date().toISOString().slice(0, 10),
        totalAmount: 0,
        tax: 0,
        currency: user.currency,
        suggestedCategory: fallbackCat?.name ?? "Other Expense",
        suggestedCategoryId: fallbackCat?.id ?? null,
        paymentMethod: "UPI",
        lineItems: [],
        confidence: 0.4,
      },
      mode: "manual_review",
      warning:
        "AI OCR service is currently unconfigured or unavailable; receipt image was saved securely so you can enter/review details below.",
    });
  } catch (error) {
    console.error("[Receipt Scan POST]", error);
    return NextResponse.json(
      { error: "Failed to process receipt upload" },
      { status: 500 }
    );
  }
}
