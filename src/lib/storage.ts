import { put, get, del } from "@vercel/blob";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const LOCAL_UPLOAD_DIR = path.join(process.cwd(), ".local-uploads");

function hasBlobToken(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

/**
 * Stores a receipt or avatar file privately in Vercel Blob (or local disk in offline dev).
 * Returns a storage key prefixed with `blob:` or `local:`.
 */
export async function storePrivateFile(
  userId: string,
  folder: "receipts" | "avatars",
  filename: string,
  buffer: Buffer,
  contentType: string
): Promise<string> {
  const ext = path.extname(filename).toLowerCase() || ".bin";
  const safeKey = `${folder}/${userId}/${Date.now()}-${crypto.randomUUID()}${ext}`;

  if (hasBlobToken()) {
    try {
      const result = await put(safeKey, buffer, {
        access: "private",
        contentType,
        addRandomSuffix: false,
      });
      return `blob:${result.pathname}`;
    } catch (err) {
      if (process.env.VERCEL) {
        throw err;
      }
      console.warn("[Storage] Blob upload failed locally, using disk fallback:", err);
    }
  }

  const targetPath = path.join(LOCAL_UPLOAD_DIR, safeKey);
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, buffer);
  return `local:${safeKey}`;
}

export async function readPrivateFile(
  storageKey: string
): Promise<{ stream: ReadableStream<Uint8Array> | Buffer; contentType: string } | null> {
  if (storageKey.startsWith("blob:")) {
    const pathname = storageKey.slice("blob:".length);
    const result = await get(pathname, { access: "private" });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    return {
      stream: result.stream as ReadableStream<Uint8Array>,
      contentType: result.blob.contentType || "application/octet-stream",
    };
  }

  if (storageKey.startsWith("local:")) {
    const relPath = storageKey.slice("local:".length);
    const resolved = path.resolve(LOCAL_UPLOAD_DIR, relPath);
    if (!resolved.startsWith(path.resolve(LOCAL_UPLOAD_DIR))) {
      return null;
    }
    try {
      const buf = await fs.readFile(resolved);
      const ext = path.extname(relPath).toLowerCase();
      const contentType =
        ext === ".png"
          ? "image/png"
          : ext === ".webp"
            ? "image/webp"
            : ext === ".pdf"
              ? "application/pdf"
              : "image/jpeg";
      return { stream: buf, contentType };
    } catch {
      return null;
    }
  }

  return null;
}

export async function deletePrivateFile(storageKey: string): Promise<void> {
  try {
    if (storageKey.startsWith("blob:")) {
      const pathname = storageKey.slice("blob:".length);
      await del(pathname);
    } else if (storageKey.startsWith("local:")) {
      const relPath = storageKey.slice("local:".length);
      const resolved = path.resolve(LOCAL_UPLOAD_DIR, relPath);
      if (resolved.startsWith(path.resolve(LOCAL_UPLOAD_DIR))) {
        await fs.unlink(resolved).catch(() => {});
      }
    }
  } catch (err) {
    console.warn("[Storage] Failed deleting file:", err);
  }
}
