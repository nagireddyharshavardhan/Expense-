"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Crop,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  RotateCw,
  Sparkles,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PAYMENT_METHODS, formatCurrency } from "@/lib/format";
import type { CategoryOption } from "@/components/transaction-modal";

interface ScanBillModalProps {
  open: boolean;
  onClose: () => void;
  categories: CategoryOption[];
  currency: string;
  onSaved: () => void;
}

interface ExtractedReceipt {
  merchant: string;
  date: string;
  totalAmount: number;
  tax?: number | null;
  currency: string;
  suggestedCategory: string;
  suggestedCategoryId: string | null;
  paymentMethod: string;
  lineItems: Array<{ name: string; quantity?: number; price: number }>;
  confidence?: number;
}

interface StatementCandidate {
  tempId: string;
  title: string;
  amount: number;
  type: "expense" | "income";
  date: string;
  categoryId: string | null;
  categoryName: string;
  paymentMethod: string;
  isDuplicate: boolean;
  selected: boolean;
}

export function ScanBillModal({
  open,
  onClose,
  categories,
  currency,
  onSaved,
}: ScanBillModalProps) {
  const [mode, setMode] = useState<"camera" | "upload" | "statement">("upload");
  const [step, setStep] = useState<"select" | "preview" | "review" | "statement_review">("select");

  // Camera state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Image/file preview + crop/rotate state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0);
  const [trimEdges, setTrimEdges] = useState(false);

  // Processing & extraction state
  const [scanning, setScanning] = useState(false);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedReceipt | null>(null);

  // Editable review form
  const [merchant, setMerchant] = useState("");
  const [date, setDate] = useState("");
  const [amount, setAmount] = useState("");
  const [tax, setTax] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [saving, setSaving] = useState(false);

  // Statement import state
  const [candidates, setCandidates] = useState<StatementCandidate[]>([]);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  useEffect(() => {
    if (!open) {
      stopCamera();
      setStep("select");
      setSelectedFile(null);
      setPreviewUrl(null);
      setRotation(0);
      setTrimEdges(false);
      setExtracted(null);
      setReceiptUrl(null);
      setCandidates([]);
      setCameraError(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open || mode !== "camera" || step !== "select") {
      stopCamera();
      return;
    }
    let active = true;
    setCameraError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera API is not supported in this browser. Use Upload File instead.");
      return;
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode } })
      .then((stream) => {
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      })
      .catch(() => {
        setCameraError(
          "Camera permission denied or unavailable. Please allow camera access or upload a receipt image."
        );
      });

    return () => {
      active = false;
      stopCamera();
    };
  }, [open, mode, step, facingMode]);

  function handleFileChosen(file: File) {
    if (mode === "statement") {
      handleStatementUpload(file);
      return;
    }
    setSelectedFile(file);
    setRotation(0);
    setTrimEdges(false);
    if (file.type.startsWith("image/")) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    } else {
      setPreviewUrl(null);
    }
    setStep("preview");
  }

  function captureFromCamera() {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `receipt-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        stopCamera();
        handleFileChosen(file);
      },
      "image/jpeg",
      0.92
    );
  }

  async function buildTransformedFile(): Promise<File | null> {
    if (!selectedFile) return null;
    if (!selectedFile.type.startsWith("image/") || (rotation === 0 && !trimEdges)) {
      return selectedFile;
    }

    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const rad = (rotation * Math.PI) / 180;
        const swap = rotation % 180 !== 0;
        const srcW = trimEdges ? img.width * 0.86 : img.width;
        const srcH = trimEdges ? img.height * 0.86 : img.height;
        const srcX = trimEdges ? img.width * 0.07 : 0;
        const srcY = trimEdges ? img.height * 0.07 : 0;

        const canvas = document.createElement("canvas");
        canvas.width = swap ? srcH : srcW;
        canvas.height = swap ? srcW : srcH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(selectedFile);
          return;
        }
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate(rad);
        ctx.drawImage(
          img,
          srcX,
          srcY,
          srcW,
          srcH,
          -srcW / 2,
          -srcH / 2,
          srcW,
          srcH
        );
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(selectedFile);
              return;
            }
            resolve(
              new File([blob], selectedFile.name, {
                type: "image/jpeg",
              })
            );
          },
          "image/jpeg",
          0.92
        );
      };
      img.onerror = () => resolve(selectedFile);
      img.src = previewUrl || "";
    });
  }

  async function submitScan() {
    const fileToSend = await buildTransformedFile();
    if (!fileToSend) return;

    setScanning(true);
    try {
      const form = new FormData();
      form.append("file", fileToSend);
      const res = await fetch("/api/receipts/scan", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not extract receipt data.");
        return;
      }

      if (data.warning) {
        toast.info(data.warning);
      }

      const ext = data.extracted as ExtractedReceipt;
      setReceiptUrl(data.receiptUrl || null);
      setExtracted(ext);
      setMerchant(ext.merchant || "Scanned Receipt");
      setDate(ext.date || new Date().toISOString().slice(0, 10));
      setAmount(ext.totalAmount ? String(ext.totalAmount) : "");
      setTax(ext.tax != null ? String(ext.tax) : "");
      setCategoryId(ext.suggestedCategoryId || "");
      setPaymentMethod(ext.paymentMethod || "UPI");
      setStep("review");
    } catch {
      toast.error("Failed to upload and scan receipt.");
    } finally {
      setScanning(false);
    }
  }

  async function saveReviewedReceipt(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!merchant.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error("Please confirm merchant and a positive total amount.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: merchant.trim(),
          merchant: merchant.trim(),
          amount: numericAmount,
          type: "expense",
          categoryId: categoryId || null,
          date,
          paymentMethod,
          notes:
            extracted?.lineItems && extracted.lineItems.length > 0
              ? `Items: ${extracted.lineItems.map((i) => `${i.name} (${i.price})`).join(", ")}`
              : tax
                ? `Tax: ${tax}`
                : null,
          receiptUrl,
          receiptMetadata: extracted ? { ...extracted, tax: Number(tax) || 0 } : null,
          source: "receipt",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to save scanned expense");
        return;
      }
      toast.success("Receipt expense saved!");
      if (data.budgetAlert) {
        toast.warning(
          `Budget Alert (${data.budgetAlert.level}): ${data.budgetAlert.categoryName} is at ${data.budgetAlert.percentage}%!`
        );
      }
      onSaved();
      onClose();
    } catch {
      toast.error("Error saving transaction");
    } finally {
      setSaving(false);
    }
  }

  async function handleStatementUpload(file: File) {
    setScanning(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/receipts/statement", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to parse bank statement");
        return;
      }
      setCandidates(data.candidates || []);
      setStep("statement_review");
    } catch {
      toast.error("Failed to analyze bank statement");
    } finally {
      setScanning(false);
    }
  }

  async function confirmStatementImport() {
    const chosen = candidates.filter((c) => c.selected);
    if (chosen.length === 0) {
      toast.error("Select at least one transaction to import.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          skipDuplicates: true,
          rows: chosen.map((c) => ({
            title: c.title,
            amount: c.amount,
            type: c.type,
            categoryId: c.categoryId,
            date: c.date,
            paymentMethod: c.paymentMethod,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Import failed");
        return;
      }
      toast.success(
        `Imported ${data.importedCount} transactions (${data.skippedDuplicates} duplicates skipped).`
      );
      onSaved();
      onClose();
    } catch {
      toast.error("Import error");
    } finally {
      setSaving(false);
    }
  }

  const expenseCategories = categories.filter((c) => c.type === "expense");

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Scan Bill or Bank Statement"
      description="Capture a receipt via camera, upload an image/PDF, or import a statement with duplicate detection."
      maxWidthClass="max-w-2xl"
    >
      {step === "select" && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted p-1">
            <button
              type="button"
              onClick={() => setMode("upload")}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                mode === "upload" ? "bg-card shadow-xs" : "text-muted-foreground"
              }`}
            >
              <Upload className="h-3.5 w-3.5" /> Upload Receipt
            </button>
            <button
              type="button"
              onClick={() => setMode("camera")}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                mode === "camera" ? "bg-card shadow-xs" : "text-muted-foreground"
              }`}
            >
              <Camera className="h-3.5 w-3.5" /> Take Photo
            </button>
            <button
              type="button"
              onClick={() => setMode("statement")}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                mode === "statement" ? "bg-card shadow-xs" : "text-muted-foreground"
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Statement
            </button>
          </div>

          {mode === "camera" ? (
            <div className="space-y-3">
              {cameraError ? (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-600 dark:text-amber-400">
                  {cameraError}
                </div>
              ) : (
                <div className="relative overflow-hidden rounded-2xl bg-black aspect-[4/3]">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
              <div className="flex flex-wrap justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setFacingMode((m) =>
                      m === "environment" ? "user" : "environment"
                    )
                  }
                >
                  <RefreshCw className="h-4 w-4" /> Flip Camera
                </Button>
                <Button
                  type="button"
                  onClick={captureFromCamera}
                  disabled={Boolean(cameraError)}
                >
                  <Camera className="h-4 w-4" /> Capture Photo
                </Button>
              </div>
            </div>
          ) : (
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files?.[0];
                if (f) handleFileChosen(f);
              }}
              className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border p-10 text-center hover:border-primary/60 cursor-pointer transition bg-muted/30"
            >
              <input
                type="file"
                className="hidden"
                accept={
                  mode === "statement"
                    ? ".csv,.pdf,text/csv,application/pdf"
                    : "image/jpeg,image/png,image/webp,application/pdf"
                }
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileChosen(f);
                }}
              />
              {scanning ? (
                <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
              ) : (
                <Upload className="h-8 w-8 text-primary mb-2" />
              )}
              <p className="text-sm font-semibold">
                {mode === "statement"
                  ? "Drop bank statement (CSV or PDF) or click to browse"
                  : "Drop receipt (JPG, PNG, WebP, PDF) or click to browse"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {mode === "statement"
                  ? "Multi-transaction extraction with automatic duplicate detection"
                  : "Max 8 MB • Stored privately & encrypted"}
              </p>
            </label>
          )}
        </div>
      )}

      {step === "preview" && (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-border bg-black/5 dark:bg-black/30 flex items-center justify-center min-h-[260px] max-h-[380px] p-4">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Receipt preview"
                style={{
                  transform: `rotate(${rotation}deg) scale(${trimEdges ? 1.12 : 1})`,
                }}
                className="max-h-[320px] rounded-lg object-contain transition-transform duration-200"
              />
            ) : (
              <div className="text-center space-y-1">
                <FileSpreadsheet className="mx-auto h-10 w-10 text-primary" />
                <p className="text-sm font-medium">{selectedFile?.name}</p>
                <p className="text-xs text-muted-foreground">PDF ready for AI extraction</p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              {previewUrl && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                  >
                    <RotateCw className="h-3.5 w-3.5" /> Rotate
                  </Button>
                  <Button
                    type="button"
                    variant={trimEdges ? "default" : "outline"}
                    size="sm"
                    onClick={() => setTrimEdges((v) => !v)}
                  >
                    <Crop className="h-3.5 w-3.5" /> {trimEdges ? "Cropped" : "Auto-Crop"}
                  </Button>
                </>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setStep("select");
                  setSelectedFile(null);
                  setPreviewUrl(null);
                }}
              >
                Retake
              </Button>
            </div>
            <Button type="button" onClick={submitScan} disabled={scanning}>
              {scanning ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Extract with AI
            </Button>
          </div>
        </div>
      )}

      {step === "review" && (
        <form onSubmit={saveReviewedReceipt} className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-primary/25 bg-primary/10 px-3.5 py-2.5 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-primary">
              <CheckCircle2 className="h-4 w-4" /> Review & confirm extracted receipt details
            </span>
            {extracted?.confidence != null && (
              <Badge variant="outline">
                Confidence {Math.round(extracted.confidence * 100)}%
              </Badge>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="scan-merchant">Merchant / Title</Label>
              <Input
                id="scan-merchant"
                required
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="scan-amount">Total Amount</Label>
              <Input
                id="scan-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="scan-tax">Tax (optional)</Label>
              <Input
                id="scan-tax"
                type="number"
                step="0.01"
                min="0"
                value={tax}
                onChange={(e) => setTax(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="scan-date">Date</Label>
              <Input
                id="scan-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="scan-category">Category</Label>
              <Select
                id="scan-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                <option value="">Uncategorized</option>
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="scan-method">Payment Method</Label>
              <Select
                id="scan-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {extracted?.lineItems && extracted.lineItems.length > 0 && (
            <div className="rounded-xl border border-border p-3 space-y-1.5">
              <p className="text-xs font-semibold text-muted-foreground">
                Extracted Line Items ({extracted.lineItems.length})
              </p>
              <div className="max-h-28 overflow-y-auto space-y-1 text-xs">
                {extracted.lineItems.map((item, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>
                      {item.name} {item.quantity && item.quantity > 1 ? `×${item.quantity}` : ""}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(item.price, currency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setStep("select")}>
              Rescan
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Transaction
            </Button>
          </div>
        </form>
      )}

      {step === "statement_review" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">
              Found <strong>{candidates.length}</strong> entries •{" "}
              <strong>{candidates.filter((c) => c.isDuplicate).length}</strong> likely duplicates unchecked
            </span>
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-border rounded-xl border border-border">
            {candidates.map((c) => (
              <label
                key={c.tempId}
                className="flex items-center justify-between gap-3 p-3 text-xs hover:bg-muted/40 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={c.selected}
                    onChange={(e) =>
                      setCandidates((prev) =>
                        prev.map((row) =>
                          row.tempId === c.tempId
                            ? { ...row, selected: e.target.checked }
                            : row
                        )
                      )
                    }
                  />
                  <div className="min-w-0">
                    <p className="font-medium truncate">{c.title}</p>
                    <p className="text-muted-foreground">
                      {c.date} • {c.categoryName}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {c.isDuplicate && <Badge variant="warning">Duplicate</Badge>}
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      c.type === "income" ? "text-emerald-500" : ""
                    }`}
                  >
                    {c.type === "income" ? "+" : "-"}
                    {formatCurrency(c.amount, currency)}
                  </span>
                </div>
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setStep("select")}>
              Back
            </Button>
            <Button type="button" onClick={confirmStatementImport} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Import Selected ({candidates.filter((c) => c.selected).length})
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
