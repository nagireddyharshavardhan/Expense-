"use client";

import { createWorker, type Worker } from "tesseract.js";
import { parseReceiptText, type ParsedReceiptData } from "@/lib/receipt-ocr";

let cachedWorkerPromise: Promise<Worker> | null = null;

async function getOcrWorker(): Promise<Worker> {
  if (!cachedWorkerPromise) {
    cachedWorkerPromise = createWorker("eng");
  }
  return cachedWorkerPromise;
}

/**
 * Preprocesses an image file on an offscreen canvas:
 * - Scales to 1600px max dimension for sharp OCR
 * - Applies grayscale + contrast boost for crisp text recognition
 * - Also returns a compact 900px JPEG for fast upload & storage
 */
export async function preprocessReceiptImage(
  file: File,
  rotationDeg = 0,
  autoCrop = false
): Promise<{ ocrBlob: Blob; uploadFile: File }> {
  if (!file.type.startsWith("image/")) {
    return { ocrBlob: file, uploadFile: file };
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Failed loading image"));
      el.src = imageUrl;
    });

    const swap = rotationDeg % 180 !== 0;
    const srcW = autoCrop ? img.width * 0.88 : img.width;
    const srcH = autoCrop ? img.height * 0.88 : img.height;
    const srcX = autoCrop ? img.width * 0.06 : 0;
    const srcY = autoCrop ? img.height * 0.06 : 0;

    const renderScaled = (maxDim: number, grayscaleContrast: boolean): Promise<Blob> =>
      new Promise((resolve, reject) => {
        const baseW = swap ? srcH : srcW;
        const baseH = swap ? srcW : srcH;
        const scale = Math.min(1, maxDim / Math.max(baseW, baseH));
        // Upscale small images slightly for better Tesseract accuracy
        const finalScale = Math.max(scale, Math.min(1.8, 1200 / Math.max(baseW, baseH)));
        const targetScale = grayscaleContrast ? finalScale : Math.min(1, maxDim / Math.max(baseW, baseH));

        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(baseW * targetScale));
        canvas.height = Math.max(1, Math.round(baseH * targetScale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.save();
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((rotationDeg * Math.PI) / 180);
        ctx.drawImage(
          img,
          srcX,
          srcY,
          srcW,
          srcH,
          (-srcW * targetScale) / 2,
          (-srcH * targetScale) / 2,
          srcW * targetScale,
          srcH * targetScale
        );
        ctx.restore();

        if (grayscaleContrast) {
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const d = imgData.data;
          const contrast = 1.35;
          for (let i = 0; i < d.length; i += 4) {
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            const adj = Math.min(255, Math.max(0, (lum - 128) * contrast + 128));
            d[i] = adj;
            d[i + 1] = adj;
            d[i + 2] = adj;
          }
          ctx.putImageData(imgData, 0, 0);
        }

        canvas.toBlob(
          (blob) => {
            if (!blob) reject(new Error("Canvas export failed"));
            else resolve(blob);
          },
          "image/jpeg",
          grayscaleContrast ? 0.92 : 0.85
        );
      });

    const [ocrBlob, uploadBlob] = await Promise.all([
      renderScaled(1600, true),
      renderScaled(900, false),
    ]);

    const uploadFile = new File(
      [uploadBlob],
      file.name.replace(/\.[^.]+$/, "") + ".jpg",
      { type: "image/jpeg" }
    );

    return { ocrBlob, uploadFile };
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export async function runClientReceiptOcr(
  ocrBlob: Blob
): Promise<ParsedReceiptData> {
  const worker = await getOcrWorker();
  const { data } = await worker.recognize(ocrBlob);
  return parseReceiptText(data.text || "");
}
