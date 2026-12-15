import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, limit, HttpError } from "@/lib/api";
import { loginSchema } from "@/lib/validators";
import bcrypt from "bcryptjs";
import { clientIp, createSession, setLocaleCookie, verifyPassword } from "@/lib/auth";
import { cookieLocale } from "@/i18n/server";
import { audit } from "@/lib/audit";
import { noteSignIn } from "@/lib/devices";
import { loginTicket } from "@/lib/totp";

// Constant-ish timing when the account doesn't exist.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

export const POST = handler(async (req) => {
  const input = await body(req, loginSchema);
  await limit(`login:ip:${await clientIp()}`, 30, 900);
  await limit(`login:email:${input.email}`, 8, 900);
  const [u] = await db.select().from(schema.users).where(eq(sql`lower(${schema.users.email})`, input.email));
  const valid = await verifyPassword(input.password, u?.passwordHash ?? DUMMY_HASH);
  if (!u || !valid) {
    await audit(u?.id ?? null, "auth.login_failed", "user", u?.id, { email: input.email });
    throw new HttpError(401, "Incorrect email or password");
  }
  if (u.status !== "active") throw new HttpError(403, `This account is ${u.status}. Contact support.`, undefined, ["errorsDyn.accountStatus", { status: `$t:labels.userStatus.${u.status}` }]);
  // Two-factor accounts get a 5-minute ticket instead of a session; /api/auth/login/2fa finishes the sign-in.
  if (u.totpEnabledAt && u.totpSecret) {
    await audit(u.id, "auth.password_ok_2fa_pending", "user", u.id);
    return ok({ twoFactor: true, ticket: loginTicket(u.id, input.remember ?? true) });
  }
  await createSession(u.id, input.remember ?? true);
  await noteSignIn(u.id);
  // Language follows the account across devices; first login adopts the language chosen before signing in.
  if (u.preferredLanguage) await setLocaleCookie(u.preferredLanguage);
  else await db.update(schema.users).set({ preferredLanguage: await cookieLocale() }).where(eq(schema.users.id, u.id));
  await audit(u.id, "auth.login", "user", u.id);
  return ok({ id: u.id, role: u.primaryRole });
});
