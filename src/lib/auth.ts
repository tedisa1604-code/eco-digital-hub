import "server-only";
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { LOCALE_COOKIE, type Locale } from "@/i18n/config";
import { and, desc, eq, gt, inArray, lt, lte } from "drizzle-orm";
import { db, schema } from "@/db";

export const SESSION_COOKIE = "edh_session";
const SESSION_DAYS = 14;

export type Role = "client" | "freelancer" | "admin" | "moderator";
export type SessionUser = {
  id: string; email: string; fullName: string; primaryRole: Role; roles: Role[];
  emailVerified: boolean; status: "active" | "suspended" | "deactivated"; avatarUrl: string | null;
  preferredLanguage: Locale | null;
};

/** Remembers the chosen language in the browser for a year (not sensitive, so readable by scripts). */
export async function setLocaleCookie(locale: Locale) {
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", sameSite: "lax", maxAge: 365 * 86400, secure: process.env.NODE_ENV === "production" });
}

export const hashPassword = (pw: string) => bcrypt.hash(pw, 12);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);
export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
export const randomToken = () => randomBytes(32).toString("base64url");

/** Client IP for rate limiting and audit. Uses the X-Forwarded-For entry added by our own proxy
 *  (TRUSTED_PROXY_HOPS from the right, default 1) so clients can't spoof it by sending their own header. */
export async function clientIp() {
  const h = await headers();
  // Behind a CDN that sets a trusted header (Render/Cloudflare: True-Client-IP), prefer it.
  const trusted = process.env.CLIENT_IP_HEADER ? h.get(process.env.CLIENT_IP_HEADER) : null;
  if (trusted) return trusted.trim().slice(0, 64);
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS ?? 1));
  const chain = (h.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return (chain.length ? chain[Math.max(0, chain.length - hops)] : h.get("x-real-ip") ?? "unknown").slice(0, 64);
}

export async function createSession(userId: string, remember = true) {
  const token = randomToken();
  const h = await headers();
  // "Keep me logged in" → 14 days; otherwise a browser-session cookie backed by a 1-day server session.
  const expiresAt = new Date(Date.now() + (remember ? SESSION_DAYS : 1) * 864e5);
  await db.insert(schema.sessions).values({
    userId, tokenHash: sha256(token), expiresAt, ip: await clientIp(), userAgent: h.get("user-agent")?.slice(0, 400),
  });
  await db.update(schema.users).set({ lastLoginAt: new Date() }).where(eq(schema.users.id, userId));
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", ...(remember ? { expires: expiresAt } : {}),
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, sha256(token)));
  jar.delete(SESSION_COOKIE);
}

export async function destroyAllSessions(userId: string) {
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
}

/** Cached per request, so layouts, pages and the translator share one lookup. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const rows = await db
    .select({ u: schema.users })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.tokenHash, sha256(token)), gt(schema.sessions.expiresAt, new Date())))
    .limit(1);
  const u = rows[0]?.u;
  if (!u || u.status !== "active") return null;
  const roles = (await db.select({ role: schema.userRoles.role }).from(schema.userRoles)
    .where(eq(schema.userRoles.userId, u.id))).map((r) => r.role);
  return {
    id: u.id, email: u.email, fullName: u.fullName, primaryRole: u.primaryRole, roles,
    emailVerified: !!u.emailVerifiedAt || !emailVerificationRequired(), status: u.status, avatarUrl: u.avatarUrl, preferredLanguage: u.preferredLanguage,
  };
});

/** One-time token for email verification / password reset. Returns the raw token (only ever emailed). */
export async function issueAuthToken(userId: string, type: "email_verification" | "password_reset") {
  const token = randomToken();
  const ttl = type === "password_reset" ? 60 * 60e3 : 48 * 60 * 60e3;
  // Earlier links stay valid until they expire or one of them is used, so opening an older email still works.
  // Only expired tokens are cleared here, and at most the 5 newest are kept.
  await db.delete(schema.authTokens).where(and(eq(schema.authTokens.userId, userId), eq(schema.authTokens.type, type), lte(schema.authTokens.expiresAt, new Date())));
  const live = await db.select({ id: schema.authTokens.id }).from(schema.authTokens)
    .where(and(eq(schema.authTokens.userId, userId), eq(schema.authTokens.type, type))).orderBy(desc(schema.authTokens.expiresAt));
  if (live.length >= 5) await db.delete(schema.authTokens).where(inArray(schema.authTokens.id, live.slice(4).map((r) => r.id)));
  await db.insert(schema.authTokens).values({ userId, type, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ttl) });
  return token;
}

export async function consumeAuthToken(token: string, type: "email_verification" | "password_reset") {
  // Atomic single use: the DELETE either claims the token or finds nothing.
  const [row] = await db.delete(schema.authTokens)
    .where(and(eq(schema.authTokens.tokenHash, sha256(token)), eq(schema.authTokens.type, type),
      gt(schema.authTokens.expiresAt, new Date())))
    .returning({ userId: schema.authTokens.userId });
  // One link used: every other link of the same kind for this account stops working.
  if (row) await db.delete(schema.authTokens).where(and(eq(schema.authTokens.userId, row.userId), eq(schema.authTokens.type, type)));
  return row?.userId ?? null;
}

export async function purgeExpired() {
  const now = new Date();
  await db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, now));
  await db.delete(schema.authTokens).where(lt(schema.authTokens.expiresAt, now));
}

/**
 * Email verification only makes sense when the site can actually send email. Until an email service (SMTP) is set up,
 * nobody is asked to verify; set REQUIRE_EMAIL_VERIFICATION=true to require it anyway (tests do).
 */
export function emailVerificationRequired() {
  return !!process.env.SMTP_HOST || process.env.REQUIRE_EMAIL_VERIFICATION === "true";
}
