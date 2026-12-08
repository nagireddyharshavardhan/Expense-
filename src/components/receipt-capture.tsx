"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { parseReceiptText, type ParsedReceiptData } from "@/lib/receipt-ocr";

interface ReceiptCaptureProps {
  value: string | null;
  onChange: (nextValue: string | null) => void;
  onOcrExtracted?: (data: ParsedReceiptData) => void;
}

const STORAGE_MAX_DIMENSION = 900;
const OCR_MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.75;

// Reuse a single Tesseract worker across scans for speed
let sharedWorkerPromise: Promise<
  Awaited<ReturnType<typeof import("tesseract.js")["createWorker"]>>
> | null = null;

async function getOcrWorker() {
  if (!sharedWorkerPromise) {
    sharedWorkerPromise = import("tesseract.js").then(({ createWorker }) =>
      createWorker("eng")
    );
  }
  return sharedWorkerPromise;
}

function compressCanvasToJpeg(
  source: HTMLVideoElement | HTMLImageElement,
  srcWidth: number,
  srcHeight: number
): string {
  const scale = Math.min(
    1,
    STORAGE_MAX_DIMENSION / Math.max(srcWidth, srcHeight)
  );
  const targetW = Math.max(1, Math.round(srcWidth * scale));
  const targetH = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable");
  }
  ctx.drawImage(source, 0, 0, targetW, targetH);
  return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
}

function prepareOcrImage(
  source: HTMLVideoElement | HTMLImageElement,
  srcWidth: number,
  srcHeight: number
): string {
  const scale = Math.min(2, OCR_MAX_DIMENSION / Math.max(srcWidth, srcHeight));
  const targetW = Math.max(1, Math.round(srcWidth * scale));
  const targetH = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return compressCanvasToJpeg(source, srcWidth, srcHeight);
  }
  // Grayscale + mild contrast boost improves Tesseract accuracy on receipts
  ctx.filter = "grayscale(1) contrast(1.35)";
  ctx.drawImage(source, 0, 0, targetW, targetH);
  return canvas.toDataURL("image/png");
}

export function ReceiptCapture({
  value,
  onChange,
  onOcrExtracted,
}: ReceiptCaptureProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">(
    "environment"
  );
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [startingCamera, setStartingCamera] = useState(false);
  const [scanningOcr, setScanningOcr] = useState(false);
  const [ocrPills, setOcrPills] = useState<string[]>([]);
  const [ocrMessage, setOcrMessage] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopStream();
    };
  }, [stopStream]);

  const startCamera = useCallback(
    async (mode: "environment" | "user") => {
      setCameraError(null);
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setCameraError(
          "Live camera is not supported in this browser. Use Upload Photo instead."
        );
        return;
      }

      stopStream();
      setStartingCamera(true);
      setCameraOpen(true);

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: mode } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err) {
        stopStream();
        setCameraOpen(false);
        const msg =
          err instanceof Error && err.name === "NotAllowedError"
            ? "Camera permission denied. Allow camera access or use Upload Photo."
            : "Could not access device camera. Use Upload Photo instead.";
        setCameraError(msg);
      } finally {
        setStartingCamera(false);
      }
    },
    [stopStream]
  );

  const runOcrScan = useCallback(
    async (ocrImageUrl: string) => {
      if (!onOcrExtracted) return;
      setScanningOcr(true);
      setOcrPills([]);
      setOcrMessage("Scanning receipt text...");
      try {
        const worker = await getOcrWorker();
        const {
          data: { text },
        } = await worker.recognize(ocrImageUrl);
        const parsed = parseReceiptText(text);
        onOcrExtracted(parsed);

        const pills: string[] = [];
        if (parsed.amount !== undefined) pills.push(`Amount: ${parsed.amount}`);
        if (parsed.title) pills.push(`Merchant: ${parsed.title}`);
        if (parsed.date) pills.push(`Date: ${parsed.date}`);
        if (parsed.categoryHint) pills.push(`Category: ${parsed.categoryHint}`);

        setOcrPills(pills);
        setOcrMessage(
          pills.length > 0
            ? "Auto-filled from receipt. Review below before saving."
            : "Receipt saved. No structured fields detected — enter details manually."
        );
      } catch {
        // Reset worker if it crashed so next scan can recover
        sharedWorkerPromise = null;
        setOcrPills([]);
        setOcrMessage(
          "Receipt saved. Could not read text automatically — enter details manually."
        );
      } finally {
        setScanningOcr(false);
      }
    },
    [onOcrExtracted]
  );

  const processImageSource = useCallback(
    (
      source: HTMLVideoElement | HTMLImageElement,
      width: number,
      height: number
    ) => {
      const storedJpeg = compressCanvasToJpeg(source, width, height);
      const ocrPng = prepareOcrImage(source, width, height);
      onChange(storedJpeg);
      void runOcrScan(ocrPng);
    },
    [onChange, runOcrScan]
  );

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError("Camera feed is still initializing. Please try again.");
      return;
    }
    try {
      processImageSource(video, video.videoWidth, video.videoHeight);
      stopStream();
      setCameraOpen(false);
    } catch {
      setCameraError("Failed to capture photo.");
    }
  };

  const processFile = (file: File) => {
    setCameraError(null);
    if (!file.type.startsWith("image/")) {
      setCameraError("Please select an image file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          processImageSource(img, img.naturalWidth, img.naturalHeight);
        } catch {
          setCameraError("Could not process selected image.");
        }
      };
      img.onerror = () => setCameraError("Invalid image file.");
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) processFile(file);
  };

  const handleToggleFacing = () => {
    const next = facingMode === "environment" ? "user" : "environment";
    setFacingMode(next);
    startCamera(next);
  };

  return (
    <div className="space-y-2.5 rounded-2xl border border-slate-200/90 bg-gradient-to-br from-slate-50 to-emerald-50/30 p-3.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
          <label className="block text-xs font-bold text-slate-800">
            Smart Receipt Scanner
          </label>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
            Auto-Fill OCR
          </span>
        </div>
        {value && !cameraOpen && (
          <button
            type="button"
            onClick={() => {
              onChange(null);
              setOcrPills([]);
              setOcrMessage(null);
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Remove</span>
          </button>
        )}
      </div>

      {cameraError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          {cameraError}
        </div>
      )}

      {cameraOpen ? (
        <div className="rounded-xl border border-slate-200 bg-slate-950 overflow-hidden shadow-sm">
          <div className="relative aspect-video w-full bg-slate-900 flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="h-full w-full object-cover"
            />
            {startingCamera && (
              <span className="absolute text-xs font-medium text-white/80">
                Starting camera...
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 bg-slate-900 px-3 py-2.5">
            <button
              type="button"
              onClick={() => {
                stopStream();
                setCameraOpen(false);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>Cancel</span>
            </button>

            <button
              type="button"
              onClick={handleCapture}
              disabled={startingCamera}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer shadow-xs"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Snap Photo</span>
            </button>

            <button
              type="button"
              onClick={handleToggleFacing}
              title="Switch camera"
              aria-label="Switch camera"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : value ? (
        <div className="space-y-2.5">
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value}
              alt="Captured receipt"
              className="max-h-44 w-full object-contain bg-slate-100/80"
            />
            {scanningOcr && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/60 backdrop-blur-xs text-xs font-semibold text-white">
                <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
                <span>Extracting amount, merchant &amp; date...</span>
              </div>
            )}
          </div>

          {ocrPills.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {ocrPills.map((pill) => (
                <span
                  key={pill}
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800"
                >
                  <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                  <span>{pill}</span>
                </span>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            {ocrMessage && (
              <p className="text-[11px] font-medium text-slate-600">
                {ocrMessage}
              </p>
            )}
            {onOcrExtracted && !scanningOcr && (
              <button
                type="button"
                onClick={() => void runOcrScan(value)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
              >
                <Sparkles className="h-3 w-3" />
                <span>Re-scan</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const file = e.dataTransfer.files?.[0];
            if (file) processFile(file);
          }}
          className={`grid grid-cols-2 gap-2.5 rounded-xl border border-dashed p-2 transition-colors ${
            dragActive
              ? "border-emerald-500 bg-emerald-50/70"
              : "border-slate-300/90 bg-white/80"
          }`}
        >
          <button
            type="button"
            onClick={() => startCamera(facingMode)}
            className="flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 cursor-pointer transition-colors"
          >
            <Camera className="h-4 w-4" />
            <span>Open Camera</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors"
          >
            <Upload className="h-4 w-4 text-emerald-600" />
            <span>Upload Photo</span>
          </button>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
}
