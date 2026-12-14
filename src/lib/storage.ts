import "server-only";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { HttpError } from "./api";
import { db, schema } from "@/db";

/**
 * Where uploads live: "fs" (UPLOAD_DIR on a persistent disk) or "db" (PostgreSQL).
 * On Render (RENDER is set) the default is "db", because free web services have no persistent disk.
 * Reads fall back to the other store, so files saved before a switch stay readable.
 */
const DRIVER = (process.env.STORAGE_DRIVER ?? (process.env.RENDER ? "db" : "fs")) as "fs" | "db";

const ROOT = path.resolve(process.env.UPLOAD_DIR ?? "./storage/uploads");
const MAX = Number(process.env.MAX_UPLOAD_MB ?? 10) * 1024 * 1024;

// Allow-list by detected content, not by the browser-supplied type alone.
const SIGNATURES: { mime: string; ext: string; test: (b: Buffer) => boolean }[] = [
  { mime: "image/png", ext: "png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: "image/jpeg", ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/webp", ext: "webp", test: (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" },
  { mime: "application/pdf", ext: "pdf", test: (b) => b.subarray(0, 5).toString() === "%PDF-" },
  { mime: "application/zip", ext: "zip", test: (b) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04 },
];
const OFFICE: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

export type Stored = { storageKey: string; fileName: string; mimeType: string; sizeBytes: number };

export async function saveUpload(file: File, folder: string, opts: { imagesOnly?: boolean } = {}): Promise<Stored> {
  if (!(file instanceof File) || file.size === 0) throw new HttpError(400, "No file received");
  if (file.size > MAX) throw new HttpError(413, `File is larger than ${MAX / 1024 / 1024} MB`, undefined, ["errorsDyn.fileTooLarge", { n: MAX / 1024 / 1024 }]);
  const buf = Buffer.from(await file.arrayBuffer());
  const sig = SIGNATURES.find((s) => s.test(buf));
  if (!sig) throw new HttpError(415, "Unsupported file type. Use PNG, JPG, WEBP, PDF, ZIP, DOCX, XLSX or PPTX.");
  if (opts.imagesOnly && !sig.mime.startsWith("image/")) throw new HttpError(415, "Please upload an image (PNG, JPG or WEBP)");
  let { mime, ext } = sig;
  const origExt = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (sig.ext === "zip" && OFFICE[origExt]) { mime = OFFICE[origExt]; ext = origExt; }
  const safeName = file.name.replace(/[^\w.\- ]+/g, "_").slice(0, 200) || `file.${ext}`;
  const storageKey = `${folder}/${randomUUID()}.${ext}`;
  if (DRIVER === "db") {
    await db.insert(schema.storedFiles).values({ key: storageKey, data: buf, mimeType: mime, sizeBytes: buf.length });
  } else {
    const full = path.join(ROOT, storageKey);
    if (!full.startsWith(ROOT + path.sep)) throw new HttpError(400, "Invalid path");
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, buf, { mode: 0o600 });
  }
  return { storageKey, fileName: safeName, mimeType: mime, sizeBytes: buf.length };
}

const fromDb = async (key: string) => (await db.select({ data: schema.storedFiles.data }).from(schema.storedFiles).where(eq(schema.storedFiles.key, key)))[0]?.data;
const fromFs = async (key: string) => {
  const full = path.join(ROOT, key);
  if (!full.startsWith(ROOT + path.sep)) throw new HttpError(400, "Invalid path");
  return readFile(full);
};

export async function readStored(storageKey: string): Promise<Buffer> {
  if (DRIVER === "db") {
    const b = await fromDb(storageKey);
    if (b) return Buffer.from(b);
    return fromFs(storageKey);
  }
  try { return await fromFs(storageKey); } catch (e) { const b = await fromDb(storageKey); if (b) return Buffer.from(b); throw e; }
}

export async function deleteStored(storageKey: string) {
  await db.delete(schema.storedFiles).where(eq(schema.storedFiles.key, storageKey)).catch(() => {});
  const full = path.join(ROOT, storageKey);
  if (full.startsWith(ROOT + path.sep)) await unlink(full).catch(() => {});
}

export function fileResponse(buf: Buffer, mime: string, name: string, inline = false) {
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": mime,
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${encodeURIComponent(name)}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=300",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; sandbox",
    },
  });
}
