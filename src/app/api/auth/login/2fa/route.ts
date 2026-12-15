import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, limit, HttpError } from "@/lib/api";
import { clientIp, createSession, setLocaleCookie } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { noteSignIn } from "@/lib/devices";
import { readTicket, unseal, verifyTotp, hashRecovery } from "@/lib/totp";

/** Second step of sign-in: a code from the authenticator app, or one of the single-use recovery codes. */
export const POST = handler(async (req) => {
  await limit(`2fa:ip:${await clientIp()}`, 30, 900);
  const { ticket, code } = await body(req, z.object({ ticket: z.string().min(20).max(500), code: z.string().trim().min(6).max(12) }));
  const t = readTicket(ticket);
  if (!t) throw new HttpError(401, "Your sign-in timed out. Please enter your password again.");
  await limit(`2fa:user:${t.u}`, 6, 900);
  const [u] = await db.select({ id: schema.users.id, status: schema.users.status, secret: schema.users.totpSecret, recovery: schema.users.totpRecovery, lang: schema.users.preferredLanguage, role: schema.users.primaryRole })
    .from(schema.users).where(eq(schema.users.id, t.u));
  if (!u || u.status !== "active" || !u.secret) throw new HttpError(401, "Please sign in again");
  let okCode = verifyTotp(unseal(u.secret), code) !== null;
  let usedRecovery = false;
  if (!okCode && /[A-Za-z]/.test(code)) {
    const h = hashRecovery(code), list = u.recovery ?? [];
    if (list.includes(h)) {
      okCode = usedRecovery = true;
      await db.update(schema.users).set({ totpRecovery: list.filter((x) => x !== h) }).where(eq(schema.users.id, u.id)); // single use
    }
  }
  if (!okCode) { await audit(u.id, "auth.2fa_failed", "user", u.id); throw new HttpError(401, "That code isn't right. Check your authenticator app and try again."); }
  await createSession(u.id, t.r);
  if (u.lang) await setLocaleCookie(u.lang);
  await noteSignIn(u.id);
  await audit(u.id, usedRecovery ? "auth.login_recovery_code" : "auth.login", "user", u.id, { twoFactor: true });
  return ok({ id: u.id, role: u.role, recoveryLeft: usedRecovery ? (u.recovery?.length ?? 1) - 1 : undefined });
});
