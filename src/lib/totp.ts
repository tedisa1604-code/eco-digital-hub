import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/** RFC 6238 time-based one-time passwords (Google Authenticator, Microsoft Authenticator, Authy…), 6 digits, 30 s. */
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function base32(buf: Buffer) {
  let bits = 0, value = 0, out = "";
  for (const b of buf) { value = (value << 8) | b; bits += 8; while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}
function unbase32(s: string) {
  let bits = 0, value = 0; const out: number[] = [];
  for (const c of s.replace(/=+$/, "").toUpperCase()) { const i = B32.indexOf(c); if (i < 0) continue; value = (value << 5) | i; bits += 5; if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
}
function hotp(secret: Buffer, counter: number) {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(counter));
  const h = createHmac("sha1", secret).update(msg).digest();
  const o = h[h.length - 1] & 15;
  return ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
}
export const newSecret = () => base32(randomBytes(20));
/** Accepts the current code and one step either side (clock drift). Returns the matched time step, or null. */
export function verifyTotp(secretB32: string, code: string, now = Date.now()) {
  const c = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return null;
  const key = unbase32(secretB32), step = Math.floor(now / 30000);
  for (const d of [0, -1, 1]) {
    const expect = Buffer.from(hotp(key, step + d)), got = Buffer.from(c);
    if (timingSafeEqual(expect, got)) return step + d;
  }
  return null;
}
export const totpNow = (secretB32: string, now = Date.now()) => hotp(unbase32(secretB32), Math.floor(now / 30000));
export const otpauthUri = (secretB32: string, account: string) =>
  `otpauth://totp/${encodeURIComponent(`Eco Digital Hub:${account}`)}?secret=${secretB32}&issuer=${encodeURIComponent("Eco Digital Hub")}&algorithm=SHA1&digits=6&period=30`;

/** Secrets at rest: AES-256-GCM with a key derived from SESSION_SECRET. */
const key = () => createHash("sha256").update(`totp|${process.env.SESSION_SECRET ?? "dev-only-secret"}`).digest();
export function seal(plain: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `v1.${iv.toString("base64url")}.${enc.toString("base64url")}.${c.getAuthTag().toString("base64url")}`;
}
export function unseal(sealed: string) {
  const [v, iv, enc, tag] = sealed.split(".");
  if (v !== "v1") throw new Error("bad secret");
  const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(enc, "base64url")), d.final()]).toString("utf8");
}

/** Ten single-use recovery codes like "7KQ4-M2XD"; only their hashes are stored. */
export function recoveryCodes() {
  const codes = Array.from({ length: 10 }, () => { const s = base32(randomBytes(5)).slice(0, 8); return `${s.slice(0, 4)}-${s.slice(4)}`; });
  return { codes, hashes: codes.map(hashRecovery) };
}
export const hashRecovery = (c: string) => createHash("sha256").update(`rc|${c.replace(/[\s-]/g, "").toUpperCase()}`).digest("hex");

/** Short-lived signed ticket between "password OK" and "code OK" at sign-in (5 minutes). */
export function loginTicket(userId: string, remember: boolean) {
  const payload = Buffer.from(JSON.stringify({ u: userId, r: remember, e: Date.now() + 5 * 60_000 })).toString("base64url");
  const sig = createHmac("sha256", process.env.SESSION_SECRET ?? "dev-only-secret").update(`2fa|${payload}`).digest("base64url");
  return `${payload}.${sig}`;
}
export function readTicket(ticket: string) {
  const [payload, sig] = ticket.split(".");
  if (!payload || !sig) return null;
  const good = createHmac("sha256", process.env.SESSION_SECRET ?? "dev-only-secret").update(`2fa|${payload}`).digest("base64url");
  if (good.length !== sig.length || !timingSafeEqual(Buffer.from(good), Buffer.from(sig))) return null;
  const p = JSON.parse(Buffer.from(payload, "base64url").toString()) as { u: string; r: boolean; e: number };
  return p.e > Date.now() ? p : null;
}
