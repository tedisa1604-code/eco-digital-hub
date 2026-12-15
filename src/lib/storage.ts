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
/** Audio and video (portfolio only) may be larger; kept modest because the free database is small. */
const MEDIA_MAX = Number(process.env.MAX_MEDIA_MB ?? 25) * 1024 * 1024;

// Allow-list by detected content, not by the browser-supplied type alone.
const SIGNATURES: { mime: string; ext: string; test: (b: Buffer) => boolean }[] = [
  { mime: "image/png", ext: "png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: "image/jpeg", ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/webp", ext: "webp", test: (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" },
  { mime: "application/pdf", ext: "pdf", test: (b) => b.subarray(0, 5).toString() === "%PDF-" },
  { mime: "application/zip", ext: "zip", test: (b) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04 },
  { mime: "image/gif", ext: "gif", test: (b) => /^GIF8[79]a$/.test(b.subarray(0, 6).toString("latin1")) },
];
const ftyp = (b: Buffer) => b.subarray(4, 8).toString("latin1") === "ftyp" ? b.subarray(8, 12).toString("latin1") : null;
/** Audio and video, recognised by their content. Accepted only where media is allowed (portfolio). */
const MEDIA: { mime: string; ext: string; test: (b: Buffer) => boolean }[] = [
  { mime: "audio/mpeg", ext: "mp3", test: (b) => b.subarray(0, 3).toString("latin1") === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x06) !== 0) },
  { mime: "audio/wav", ext: "wav", test: (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WAVE" },
  { mime: "audio/ogg", ext: "ogg", test: (b) => b.subarray(0, 4).toString("latin1") === "OggS" },
  { mime: "audio/flac", ext: "flac", test: (b) => b.subarray(0, 4).toString("latin1") === "fLaC" },
  { mime: "audio/mp4", ext: "m4a", test: (b) => ["M4A ", "M4B "].includes(ftyp(b) ?? "") },
  { mime: "video/quicktime", ext: "mov", test: (b) => ftyp(b) === "qt  " },
  { mime: "video/mp4", ext: "mp4", test: (b) => { const f = ftyp(b); return f !== null && !/^(hei[cx]|hev[cx]|mif1|msf1|avi[fs])/.test(f); } }, // not HEIC/AVIF photos
  { mime: "video/webm", ext: "webm", test: (b) => b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3 },
];
export const isMedia = (mime: string) => mime.startsWith("audio/") || mime.startsWith("video/");
const OFFICE: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

export type Stored = { storageKey: string; fileName: string; mimeType: string; sizeBytes: number };

export async function saveUpload(file: File, folder: string, opts: { imagesOnly?: boolean; media?: boolean } = {}): Promise<Stored> {
  if (!(file instanceof File) || file.size === 0) throw new HttpError(400, "No file received");
  const ceiling = opts.media ? Math.max(MAX, MEDIA_MAX) : MAX;
  if (file.size > ceiling) throw new HttpError(413, `File is larger than ${ceiling / 1024 / 1024} MB`, undefined, ["errorsDyn.fileTooLarge", { n: ceiling / 1024 / 1024 }]);
  const buf = Buffer.from(await file.arrayBuffer());
  const sig = SIGNATURES.find((s) => s.test(buf)) ?? (opts.media ? MEDIA.find((s) => s.test(buf)) : undefined);
  if (!sig) throw new HttpError(415, opts.media
    ? "Unsupported file type. Use JPG, PNG, WEBP, GIF, MP3, WAV, M4A, OGG, MP4, MOV, WEBM, PDF, ZIP, DOCX, XLSX or PPTX."
    : "Unsupported file type. Use PNG, JPG, WEBP, PDF, ZIP, DOCX, XLSX or PPTX.");
  // Documents and images keep the normal size limit; only audio and video use the larger one.
  if (!isMedia(sig.mime) && buf.length > MAX) throw new HttpError(413, `File is larger than ${MAX / 1024 / 1024} MB`, undefined, ["errorsDyn.fileTooLarge", { n: MAX / 1024 / 1024 }]);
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

/**
 * Sends a stored file. Audio and video answer "Range" requests (needed for seeking, and by Safari/iPhone to play at all).
 */
export function fileResponse(buf: Buffer, mime: string, name: string, inline = false, range?: string | null) {
  const headers: Record<string, string> = {
    "Content-Type": mime,
    "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${encodeURIComponent(name)}"`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, max-age=300",
    "Content-Security-Policy": "default-src 'none'; img-src 'self'; media-src 'self'; sandbox",
    "Accept-Ranges": isMedia(mime) ? "bytes" : "none",
  };
  const m = isMedia(mime) && range ? /^bytes=(\d*)-(\d*)$/.exec(range.trim()) : null;
  if (m && (m[1] || m[2])) {
    const size = buf.length;
    let start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    let end = m[1] && m[2] ? Number(m[2]) : size - 1;
    end = Math.min(end, size - 1);
    if (start > end || start >= size) return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` } });
    start = Math.max(0, start);
    return new Response(new Uint8Array(buf.subarray(start, end + 1)), { status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) } });
  }
  return new Response(new Uint8Array(buf), { headers: { ...headers, "Content-Length": String(buf.length) } });
}
