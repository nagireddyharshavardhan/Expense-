export interface ParsedReceiptData {
  amount?: number;
  title?: string;
  date?: string; // YYYY-MM-DD
  categoryHint?: string;
  rawText: string;
}

const CATEGORY_KEYWORDS: Array<{ category: string; keywords: string[] }> = [
  {
    category: "Shopping",
    keywords: [
      "samsung",
      "apple",
      "iphone",
      "boat",
      "speaker",
      "bluetooth",
      "earbuds",
      "buds",
      "electronics",
      "amazon",
      "flipkart",
      "myntra",
      "retail",
      "mall",
      "fashion",
      "apparel",
      "laptop",
      "mobile",
      "hsn",
      "mrp",
    ],
  },
  {
    category: "Food & Dining",
    keywords: [
      "restaurant",
      "cafe",
      "coffee",
      "dining",
      "swiggy",
      "zomato",
      "pizza",
      "burger",
      "bakery",
      "kitchen",
      "bistro",
    ],
  },
  {
    category: "Groceries",
    keywords: [
      "grocery",
      "supermarket",
      "mart",
      "blinkit",
      "zepto",
      "bigbasket",
      "dmart",
      "reliance smart",
      "vegetables",
      "dairy",
    ],
  },
  {
    category: "Transport",
    keywords: [
      "uber",
      "ola",
      "rapido",
      "metro",
      "fuel",
      "petrol",
      "diesel",
      "parking",
      "toll",
      "airlines",
      "railway",
      "irctc",
    ],
  },
  {
    category: "Health & Fitness",
    keywords: [
      "pharmacy",
      "medical",
      "clinic",
      "hospital",
      "apollo",
      "medplus",
      "gym",
      "fitness",
      "diagnostic",
    ],
  },
  {
    category: "Utilities & Bills",
    keywords: [
      "electricity",
      "water bill",
      "broadband",
      "internet bill",
      "recharge",
      "airtel",
      "jio",
      "bescom",
      "utility",
    ],
  },
  {
    category: "Entertainment",
    keywords: [
      "cinema",
      "movie",
      "pvr",
      "inox",
      "netflix",
      "spotify",
      "concert",
      "theatre",
    ],
  },
];

const NOISE_HEADER_RE =
  /^(sample\s*bill|tax\s*invoice|invoice|receipt|bill\s*(from|to|no|number|date)|gstin|vat\s*no|original|duplicate|cash\s*memo|estimate|quotation|date|time|tel|phone|mobile|website|address|place\s*of\s*supply|order)/i;

function extractAmount(lines: string[]): number | undefined {
  const totalRegex =
    /(?:grand\s*total|total\s*amount|amount\s*paid|net\s*amount|balance\s*due|payable|total)[^\d\n]{0,8}([\d,]+(?:\.\d{1,2})?)(?!\s*%)/i;

  const candidates: number[] = [];
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (/total\s*amount\s*in\s*words/i.test(line)) continue;
    const match = line.match(totalRegex);
    if (match) {
      const val = Number(match[1].replace(/,/g, ""));
      if (Number.isFinite(val) && val > 0 && val < 10_000_000) {
        candidates.push(Math.round(val * 100) / 100);
      }
    }
  }
  if (candidates.length > 0) {
    return Math.max(...candidates);
  }

  const allNumbers: number[] = [];
  const moneyRegex = /(?:₹|rs\.?|inr|\$|€|£)?\s*([\d,]+\.\d{1,2})\b/gi;
  for (const line of lines) {
    let m: RegExpExecArray | null;
    while ((m = moneyRegex.exec(line)) !== null) {
      const val = Number(m[1].replace(/,/g, ""));
      if (Number.isFinite(val) && val > 0 && val < 10_000_000) {
        allNumbers.push(val);
      }
    }
  }

  if (allNumbers.length > 0) {
    return Math.round(Math.max(...allNumbers) * 100) / 100;
  }
  return undefined;
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

function formatIsoDate(y: number, m: number, d: number): string | undefined {
  if (y < 2000 || y > 2099 || m < 1 || m > 12 || d < 1 || d > 31) {
    return undefined;
  }
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function parseDateFromChunk(chunk: string): string | undefined {
  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = chunk.match(/\b(20\d{2})\s*[-/]\s*(\d{1,2})\s*[-/]\s*(\d{1,2})\b/);
  if (isoMatch) {
    return formatIsoDate(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3])
    );
  }

  // DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = chunk.match(/\b(\d{1,2})\s*[-/]\s*(\d{1,2})\s*[-/]\s*(20\d{2})\b/);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    // Prefer DD-MM-YYYY when first <= 31, fallback to MM-DD-YYYY if second > 12
    const day = second > 12 ? second : first;
    const month = second > 12 ? first : second;
    return formatIsoDate(year, month, day);
  }

  // 11 Jun 2020 or Jun 11, 2020
  const namedMatch = chunk.match(
    /\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s,]+(20\d{2})\b/i
  );
  if (namedMatch) {
    const month = MONTH_MAP[namedMatch[2].toLowerCase().slice(0, 3)];
    return formatIsoDate(Number(namedMatch[3]), month, Number(namedMatch[1]));
  }

  return undefined;
}

function extractDate(lines: string[], fullText: string): string | undefined {
  // Prioritize lines explicitly labeled Bill Date / Invoice Date / Date (not Due Date)
  for (const line of lines) {
    if (/(?:bill\s*date|invoice\s*date|receipt\s*date|\bdate\b)/i.test(line) && !/due\s*date/i.test(line)) {
      const parsed = parseDateFromChunk(line);
      if (parsed) return parsed;
    }
  }
  return parseDateFromChunk(fullText);
}

function cleanMerchantCandidate(raw: string): string {
  // Split multi-column OCR lines (2+ spaces) or trailing invoice metadata
  const firstCol = raw.split(/\s{2,}|(?:bill\s*to|vehicle\s*no|po\s*no|e-way)/i)[0] ?? raw;
  return firstCol
    .replace(/[^a-zA-Z0-9\s&'.,-]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+[a-z]{1,2}$/i, "")
    .trim();
}

function extractMerchant(lines: string[]): string | undefined {
  // Prefer explicit "Bill From" next line if present
  for (let i = 0; i < Math.min(lines.length - 1, 15); i++) {
    if (/^bill\s*from\b/i.test(lines[i])) {
      const next = cleanMerchantCandidate(lines[i + 1]);
      if (next.length >= 3 && !NOISE_HEADER_RE.test(next)) {
        return next;
      }
    }
  }

  for (const raw of lines.slice(0, 8)) {
    const cleaned = cleanMerchantCandidate(raw);
    if (
      cleaned.length >= 3 &&
      cleaned.length <= 60 &&
      /[a-zA-Z]{3,}/.test(cleaned) &&
      !NOISE_HEADER_RE.test(cleaned)
    ) {
      return cleaned;
    }
  }
  return undefined;
}

function detectCategoryHint(text: string): string | undefined {
  const lower = text.toLowerCase();
  for (const entry of CATEGORY_KEYWORDS) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      return entry.category;
    }
  }
  return undefined;
}

export function parseReceiptText(rawText: string): ParsedReceiptData {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return {
    amount: extractAmount(lines),
    title: extractMerchant(lines),
    date: extractDate(lines, rawText),
    categoryHint: detectCategoryHint(rawText),
    rawText,
  };
}
