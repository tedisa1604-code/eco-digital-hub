import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db, schema } from "./index";

/**
 * Creates receiving accounts listed in the PAYMENT_ACCOUNTS_JSON setting (kept in the host's private settings,
 * never in the public repository). Accounts that already exist (same provider + number) are left alone, so admin
 * edits in the dashboard are never overwritten. Logos are only downloaded from logo.et, and only PNG/JPG/WEBP.
 *
 * Format: [{"provider":"Awash Bank","kind":"bank","accountName":"…","accountNumber":"…","currency":"ETB","logoUrl":"https://logo.et/logos/…png"}]
 */
type In = { provider: string; kind?: "bank" | "wallet"; accountName: string; accountNumber: string; currency?: "ETB" | "USD"; logoUrl?: string; instructions?: string };

const sniff = (b: Buffer) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? "image/png"
  : b[0] === 0xff && b[1] === 0xd8 ? "image/jpeg" : b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" ? "image/webp" : null;

async function fetchLogo(url: string) {
  const u = new URL(url);
  if (u.protocol !== "https:" || u.hostname !== "logo.et") throw new Error(`logo host not allowed: ${u.hostname}`);
  const res = await fetch(u, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`logo download failed: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > 2 * 1024 * 1024) throw new Error("logo too large");
  const mime = sniff(buf);
  if (!mime) throw new Error("logo is not an image");
  const key = `payment-logos/${randomUUID()}.${mime.split("/")[1].replace("jpeg", "jpg")}`;
  await db.insert(schema.storedFiles).values({ key, data: buf, mimeType: mime, sizeBytes: buf.length });
  return { key, mime };
}

export async function importPaymentAccounts(json = process.env.PAYMENT_ACCOUNTS_JSON) {
  if (!json?.trim()) return 0;
  let list: In[];
  try { list = JSON.parse(json); } catch { console.error("[payment-accounts] PAYMENT_ACCOUNTS_JSON is not valid JSON; skipped"); return 0; }
  let added = 0;
  for (const [i, a] of list.entries()) {
    const number = String(a.accountNumber ?? "").replace(/\s+/g, "");
    if (!a.provider || !a.accountName || !/^[0-9A-Za-z+-]{4,60}$/.test(number)) { console.error(`[payment-accounts] entry ${i + 1} skipped: missing or invalid fields`); continue; }
    const [exists] = await db.select({ id: schema.paymentAccounts.id, logoKey: schema.paymentAccounts.logoKey }).from(schema.paymentAccounts)
      .where(and(eq(schema.paymentAccounts.provider, a.provider), eq(schema.paymentAccounts.accountNumber, number))).limit(1);
    if (exists) {
      // Retry a logo that couldn't be downloaded last time; never replace one that's there.
      if (!exists.logoKey && a.logoUrl) {
        const l = await fetchLogo(a.logoUrl).catch((e) => { console.error(`[payment-accounts] ${a.provider}: ${e.message}`); return null; });
        if (l) await db.update(schema.paymentAccounts).set({ logoKey: l.key, logoMime: l.mime }).where(eq(schema.paymentAccounts.id, exists.id));
      }
      continue;
    }
    let logo: { key: string; mime: string } | null = null;
    if (a.logoUrl) logo = await fetchLogo(a.logoUrl).catch((e) => { console.error(`[payment-accounts] ${a.provider}: ${e.message}`); return null; });
    await db.insert(schema.paymentAccounts).values({
      provider: a.provider.slice(0, 80), kind: a.kind === "wallet" ? "wallet" : "bank", accountName: a.accountName.slice(0, 160), accountNumber: number,
      currency: a.currency === "USD" ? "USD" : "ETB", instructions: a.instructions?.slice(0, 1000) ?? null, sortOrder: i,
      logoKey: logo?.key ?? null, logoMime: logo?.mime ?? null,
    });
    added++;
  }
  console.log(`[payment-accounts] ${added} account(s) added`);
  return added;
}
