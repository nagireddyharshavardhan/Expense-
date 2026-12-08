export interface ParsedReceiptLineItem {
  name: string;
  quantity: number;
  price: number;
}

export interface ParsedReceiptData {
  merchant: string;
  date: string; // YYYY-MM-DD
  totalAmount: number;
  tax: number | null;
  currency: string;
  suggestedCategory: string;
  paymentMethod: string;
  lineItems: ParsedReceiptLineItem[];
  confidence: number;
  rawTextPreview: string;
}

const MONTH_MAP: Record<string, string> = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
};

const GENERIC_HEADER_RE =
  /^(sample\s*bill|tax\s*invoice|retail\s*invoice|invoice|receipt|online\s*fees?\s*receipt|fees?\s*receipt|cash\s*memo|bill\s*of\s*supply|estimate|quotation|original|duplicate|powered\s*by|thank\s*you|welcome)/i;

const METADATA_LINE_RE =
  /^(bill\s*(no|number|date|from|to)|due\s*date|po\s*no|e-?way|vehicle|gstin|vat\s*no|pan\s*no|phone|mobile|tel|email|website|address|place\s*of|roll\s*no|year|branch|name\s*:|rupees\s*:|electronically|s\.?no|particulars|items\b|hsn\b|qty\b|mrp\b|rate\/item|discount|tax\b|amount\b)/i;

function normalizeNumericString(raw: string): number {
  const cleaned = raw
    .replace(/,/g, "")
    .replace(/\.\.+/g, ".")
    .trim();
  const val = Number(cleaned);
  return Number.isFinite(val) ? val : NaN;
}

function isLikelyIdOrPhone(raw: string, fullLine: string): boolean {
  const digitsOnly = raw.replace(/[^0-9]/g, "");
  // Phone numbers, IMEIs, HSNs, pincodes without decimal
  if (!raw.includes(".") && digitsOnly.length >= 6 && !/,/.test(raw)) {
    if (
      /phone|mobile|tel|imei|hsn|gstin|vat|pin|roll|bill\s*no|po\s*no|coimbatore|karnataka|chennai|mysore/i.test(
        fullLine
      )
    ) {
      return true;
    }
    if (digitsOnly.length >= 9) return true;
  }
  return false;
}

function extractAmountsFromLine(line: string): number[] {
  if (/%/.test(line) && !/total|amount|balance/i.test(line)) {
    return [];
  }
  // Ignore "Total amount in words" or "Rupees : Twenty Three Thousand..."
  if (/in\s*words|only\s*$/i.test(line) && !/\d/.test(line)) {
    return [];
  }

  // Match comma-formatted numbers (23,800.00, 1,29,996) or plain numbers (29996.0, 499.00)
  // Avoid matching percentages (5.88%, 20%) or partial prefixes before commas
  const combined =
    line.match(
      /(?<![\d.,])\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?(?!\s*%)(?![\d.,])|(?<![\d.,])\d{1,7}(?:\.\d{1,2})?(?!\s*%)(?![\d.,])/g
    ) || [];
  const values: number[] = [];

  for (const token of combined) {
    if (isLikelyIdOrPhone(token, line)) continue;
    // Skip years like 2020, 2021, 2026 when they look like dates
    if (/^(19|20)\d{2}$/.test(token) && /\b\d{1,2}[-/]\w{2,9}[-/](19|20)\d{2}\b/.test(line)) {
      continue;
    }
    const num = normalizeNumericString(token);
    if (Number.isFinite(num) && num > 0 && num < 50_000_000) {
      values.push(num);
    }
  }
  return values;
}

export function extractDateFromReceiptText(text: string): string {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  const parseMatch = (str: string): string | null => {
    // Named month: 06-Feb-2021 or 06 Feb 2021
    const named1 = str.match(
      /\b(\d{1,2})[-\s/](jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*[-\s/,]*(\d{4})\b/i
    );
    if (named1) {
      const dd = named1[1].padStart(2, "0");
      const mm = MONTH_MAP[named1[2].toLowerCase()];
      const yyyy = named1[3];
      if (mm) return `${yyyy}-${mm}-${dd}`;
    }

    // YYYY-MM-DD
    const iso = str.match(/\b((?:19|20)\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/);
    if (iso) {
      const mm = iso[2].padStart(2, "0");
      const dd = iso[3].padStart(2, "0");
      if (Number(mm) >= 1 && Number(mm) <= 12 && Number(dd) >= 1 && Number(dd) <= 31) {
        return `${iso[1]}-${mm}-${dd}`;
      }
    }

    // DD-MM-YYYY or DD/MM/YYYY
    const dmy = str.match(/\b(\d{1,2})[-/](\d{1,2})[-/]((?:19|20)\d{2})\b/);
    if (dmy) {
      const first = Number(dmy[1]);
      const second = Number(dmy[2]);
      const yyyy = dmy[3];
      // Default to DD-MM-YYYY for Indian/global receipts unless second > 12
      let dd = first;
      let mm = second;
      if (second > 12 && first <= 12) {
        mm = first;
        dd = second;
      }
      if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
        return `${yyyy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
      }
    }

    return null;
  };

  // Pass 1: Prioritize Bill Date / Invoice Date / Receipt Date / Date: (excluding Due Date)
  for (const line of lines) {
    if (/due\s*date/i.test(line)) continue;
    if (/bill\s*date|invoice\s*date|receipt\s*date|txn\s*date|\bdate\s*[:\-]/i.test(line)) {
      const parsed = parseMatch(line);
      if (parsed) return parsed;
    }
  }

  // Pass 2: Any non-due date in text
  for (const line of lines) {
    if (/due\s*date/i.test(line)) continue;
    const parsed = parseMatch(line);
    if (parsed) return parsed;
  }

  return new Date().toISOString().slice(0, 10);
}

export function extractMerchantFromReceiptText(text: string): string {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length >= 3);

  // Check for "Bill From" / "Sold By" section first
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/\bbill\s*from\b|\bsold\s*by\b|\bfrom\s*:/i.test(line)) {
      const next = lines[i + 1];
      if (next && !METADATA_LINE_RE.test(next) && !GENERIC_HEADER_RE.test(next)) {
        // Handle multi-column OCR merging ("Rakesh Enterprises Zetran Technologies Pvt., Ltd.,")
        const cleaned = next.replace(/\s{2,}.*$/, "").trim();
        if (cleaned.length >= 3) return cleaned.slice(0, 100);
      }
    }
  }

  // Look for prominent organization/company names in top 10 lines
  for (const line of lines.slice(0, 10)) {
    if (GENERIC_HEADER_RE.test(line)) continue;
    if (METADATA_LINE_RE.test(line)) continue;
    if (/^\d[\d\s\-/:.,]+$/.test(line)) continue;
    if (/^\(.*\)$/.test(line)) continue;

    // Prefer lines with business/institution keywords
    if (
      /\b(college|university|school|institute|academy|enterprises|technologies|pvt|ltd|llp|inc|corp|mart|store|pharmacy|hospital|cafe|coffee|restaurant|supermarket|traders)\b/i.test(
        line
      )
    ) {
      return line.slice(0, 100);
    }
  }

  // Fallback to first meaningful non-header text line
  for (const line of lines.slice(0, 8)) {
    if (GENERIC_HEADER_RE.test(line)) continue;
    if (METADATA_LINE_RE.test(line)) continue;
    if (/^\d[\d\s\-/:.,]+$/.test(line)) continue;
    if (/[a-zA-Z]{3,}/.test(line)) {
      return line.slice(0, 100);
    }
  }

  return "Scanned Receipt";
}

export function inferCategoryFromReceiptText(text: string): string {
  const lower = text.toLowerCase();

  if (
    /\b(college|university|school|semester\s*fee|tuition|exam\s*fee|roll\s*no|student|bba|bca|btech|institute|academy|coaching)\b/.test(
      lower
    )
  ) {
    return "Education";
  }

  if (
    /\b(samsung|apple|iphone|boat|rockers|buds|electronics|imei|hsn|mrp|amazon|flipkart|myntra|fashion|apparel|enterprises|store|mall|bluetooth)\b/.test(
      lower
    )
  ) {
    return "Shopping";
  }

  if (
    /\b(swiggy|zomato|restaurant|cafe|coffee|bistro|pizza|burger|biryani|bakery|dining|kitchen|tea|starbucks|third wave)\b/.test(
      lower
    )
  ) {
    return "Food & Dining";
  }

  if (
    /\b(grocery|groceries|bigbasket|blinkit|zepto|dmart|supermarket|mart|vegetables|fruits|dairy|milk|provisions)\b/.test(
      lower
    )
  ) {
    return "Groceries";
  }

  if (
    /\b(pharmacy|apollo|medplus|hospital|clinic|medical|doctor|diagnostic|lab|health|tablet|capsule)\b/.test(
      lower
    )
  ) {
    return "Healthcare";
  }

  if (
    /\b(electricity|bescom|water\s*bill|broadband|fiber|airtel|jio|wifi|recharge|gas\s*bill|utility)\b/.test(
      lower
    )
  ) {
    return "Utilities & Bills";
  }

  if (
    /\b(uber|ola|rapido|petrol|diesel|fuel|hpcl|bpcl|indian\s*oil|metro|irctc|flight|indigo|toll|parking)\b/.test(
      lower
    )
  ) {
    return "Transport";
  }

  if (/\b(movie|cinema|pvr|inox|bookmyshow|netflix|spotify|ticket)\b/.test(lower)) {
    return "Entertainment";
  }

  return "Other Expense";
}

export function extractTotalAndTax(text: string): {
  totalAmount: number;
  tax: number | null;
} {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  let bestTotal = 0;
  let taxSum = 0;
  let foundTax = false;

  // First pass: Explicit Total Amount / Grand Total / Balance Due / Net Total / Total
  for (const line of lines) {
    if (/in\s*words|rupees\s*:/i.test(line)) continue;

    if (
      /\b(total\s*amount|grand\s*total|net\s*total|amount\s*payable|balance\s*due|net\s*payable)\b/i.test(
        line
      )
    ) {
      const nums = extractAmountsFromLine(line);
      if (nums.length > 0) {
        bestTotal = Math.max(bestTotal, nums[nums.length - 1]);
      }
    }

    if (/\b(cgst|sgst|igst|gst|vat|tax)\b/i.test(line) && !/taxable|tax\s*invoice/i.test(line)) {
      const nums = extractAmountsFromLine(line);
      if (nums.length > 0) {
        const last = nums[nums.length - 1];
        if (last >= 0 && last < 100_000) {
          taxSum += last;
          foundTax = true;
        }
      }
    }
  }

  // Second pass: Plain "TOTAL" row (e.g. "Bank Account TOTAL 23,800.00")
  if (bestTotal === 0) {
    for (const line of lines) {
      if (/subtotal|taxable|in\s*words/i.test(line)) continue;
      if (/\btotal\b/i.test(line)) {
        const nums = extractAmountsFromLine(line);
        if (nums.length > 0) {
          bestTotal = Math.max(bestTotal, nums[nums.length - 1]);
        }
      }
    }
  }

  // Third pass: Fallback to largest plausible currency amount in the document
  if (bestTotal === 0) {
    for (const line of lines) {
      if (METADATA_LINE_RE.test(line)) continue;
      const nums = extractAmountsFromLine(line);
      for (const n of nums) {
        if (n > bestTotal) bestTotal = n;
      }
    }
  }

  return {
    totalAmount: Math.round(bestTotal * 100) / 100,
    tax: foundTax ? Math.round(taxSum * 100) / 100 : null,
  };
}

export function extractLineItemsFromText(text: string): ParsedReceiptLineItem[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const items: ParsedReceiptLineItem[] = [];

  for (const line of lines) {
    if (
      METADATA_LINE_RE.test(line) ||
      GENERIC_HEADER_RE.test(line) ||
      /\b(total|subtotal|taxable|discount|shipping|amount\s*paid|balance|cgst|sgst|igst|rupees)\b/i.test(
        line
      )
    ) {
      continue;
    }

    // Match line ending with a price, e.g. "1 Semester Fee 23,800.00" or "Samsung A30 463182 1 ₹17,999 ₹16,999 ₹1000 0.00 ₹15,999"
    const m = line.match(
      /^(?:\d+\s+)?([A-Za-z][A-Za-z0-9\s\-./&()]{2,50}?)\s+(?:.*?)[₹$€£Rs.\s]*([\d,]+(?:\.\d{1,2})?)\s*$/i
    );
    if (m) {
      const name = m[1].trim();
      const price = normalizeNumericString(m[2]);
      if (
        name.length >= 3 &&
        !/^(page|bill|date|phone|mobile|gstin|imei|product\s*id)$/i.test(name) &&
        Number.isFinite(price) &&
        price > 0 &&
        price < 10_000_000
      ) {
        items.push({ name, quantity: 1, price });
      }
    }
  }

  return items.slice(0, 15);
}

/**
 * Parses raw OCR text from Indian/global receipts & invoices into structured fields.
 */
export function parseReceiptText(rawText: string): ParsedReceiptData {
  const merchant = extractMerchantFromReceiptText(rawText);
  const date = extractDateFromReceiptText(rawText);
  const { totalAmount, tax } = extractTotalAndTax(rawText);
  const suggestedCategory = inferCategoryFromReceiptText(rawText);
  const lineItems = extractLineItemsFromText(rawText);

  const lower = rawText.toLowerCase();
  const paymentMethod = lower.includes("bank")
    ? "Bank Transfer"
    : lower.includes("card") || lower.includes("visa") || lower.includes("mastercard")
      ? "Card"
      : lower.includes("cash")
        ? "Cash"
        : "UPI";

  let score = 0.45;
  if (merchant !== "Scanned Receipt") score += 0.2;
  if (totalAmount > 0) score += 0.25;
  if (date !== new Date().toISOString().slice(0, 10) || /date/i.test(rawText)) score += 0.1;

  return {
    merchant,
    date,
    totalAmount,
    tax,
    currency: /\$/.test(rawText) && !/₹|rs\.?/i.test(rawText) ? "USD" : "INR",
    suggestedCategory,
    paymentMethod,
    lineItems,
    confidence: Math.min(0.98, Math.round(score * 100) / 100),
    rawTextPreview: rawText.slice(0, 400),
  };
}
