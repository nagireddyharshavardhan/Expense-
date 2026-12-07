export interface ParsedCsvRow {
  title: string;
  merchant?: string;
  amount: number;
  type: "expense" | "income";
  category?: string;
  date: string;
  paymentMethod?: string;
  notes?: string;
}

export interface DuplicateCandidate {
  id: string;
  title: string;
  amount: number;
  date: Date | string;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseTransactionsCsv(csvText: string): ParsedCsvRow[] {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const headers = splitCsvLine(lines[0]).map((h) =>
    h.toLowerCase().replace(/[^a-z0-9]/g, "")
  );

  const findIdx = (names: string[]) =>
    headers.findIndex((h) => names.some((n) => h.includes(n)));

  const titleIdx = findIdx(["title", "description", "narration", "merchant", "memo"]);
  const amountIdx = findIdx(["amount", "debit", "value", "total"]);
  const debitIdx = findIdx(["debit", "withdrawal"]);
  const creditIdx = findIdx(["credit", "deposit"]);
  const typeIdx = findIdx(["type"]);
  const dateIdx = findIdx(["date", "txndate", "posted"]);
  const categoryIdx = findIdx(["category"]);
  const methodIdx = findIdx(["payment", "method", "mode"]);
  const notesIdx = findIdx(["note", "remark"]);

  const rows: ParsedCsvRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    if (cols.length < 2) continue;

    let rawAmount = amountIdx >= 0 ? cols[amountIdx] : "";
    let inferredType: "expense" | "income" = "expense";

    if (!rawAmount && (debitIdx >= 0 || creditIdx >= 0)) {
      const debitVal = debitIdx >= 0 ? Number(cols[debitIdx]?.replace(/[^0-9.-]/g, "")) : 0;
      const creditVal = creditIdx >= 0 ? Number(cols[creditIdx]?.replace(/[^0-9.-]/g, "")) : 0;
      if (creditVal > 0) {
        rawAmount = String(creditVal);
        inferredType = "income";
      } else if (debitVal > 0) {
        rawAmount = String(debitVal);
        inferredType = "expense";
      }
    }

    const numeric = Number(String(rawAmount).replace(/[^0-9.-]/g, ""));
    if (!Number.isFinite(numeric) || numeric === 0) continue;

    if (numeric < 0) {
      inferredType = "expense";
    }
    if (typeIdx >= 0 && cols[typeIdx]) {
      const t = cols[typeIdx].toLowerCase();
      if (t.includes("inc") || t.includes("cr") || t.includes("dep")) {
        inferredType = "income";
      } else if (t.includes("exp") || t.includes("dr") || t.includes("deb")) {
        inferredType = "expense";
      }
    }

    const title =
      (titleIdx >= 0 ? cols[titleIdx] : "") ||
      `Imported Transaction #${i}`;
    const rawDate = dateIdx >= 0 ? cols[dateIdx] : "";
    const parsedDate = rawDate ? new Date(rawDate) : new Date();
    const isoDate = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString().slice(0, 10)
      : parsedDate.toISOString().slice(0, 10);

    rows.push({
      title: title.slice(0, 160),
      amount: Math.abs(numeric),
      type: inferredType,
      category: categoryIdx >= 0 ? cols[categoryIdx] : undefined,
      date: isoDate,
      paymentMethod: methodIdx >= 0 && cols[methodIdx] ? cols[methodIdx] : "Bank Transfer",
      notes: notesIdx >= 0 ? cols[notesIdx] : undefined,
    });
  }

  return rows;
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function normalizeText(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24);
}

/**
 * Checks whether an incoming transaction matches an existing one (same amount within 0.01,
 * date within 1 day, and overlapping normalized title/merchant).
 */
export function isLikelyDuplicate(
  incoming: { title: string; amount: number; date: Date | string },
  existingList: DuplicateCandidate[]
): boolean {
  const incDate = new Date(incoming.date).getTime();
  const incNorm = normalizeText(incoming.title);

  return existingList.some((ex) => {
    const amountMatch = Math.abs(ex.amount - incoming.amount) < 0.01;
    if (!amountMatch) return false;

    const exDate = new Date(ex.date).getTime();
    const diffDays = Math.abs(incDate - exDate) / 86_400_000;
    if (diffDays > 1.5) return false;

    const exNorm = normalizeText(ex.title);
    if (!incNorm || !exNorm) return diffDays <= 1;
    return incNorm.includes(exNorm.slice(0, 6)) || exNorm.includes(incNorm.slice(0, 6));
  });
}
