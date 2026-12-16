import type { Locale } from "@/i18n/config";
import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, limit, body } from "@/lib/api";
import { getCurrentUser, issueAuthToken, clientIp } from "@/lib/auth";
import { sendEmail, appUrl } from "@/lib/email";
import { tFor } from "@/i18n/translate";
import { DEFAULT_LOCALE } from "@/i18n/config";

/**
 * Resend the verification email. Signed-in users get it for their own account; visitors (e.g. on the log-in page)
 * give an email address and always get the same answer, so the endpoint can't be used to find registered emails.
 */
export const POST = handler(async (req) => {
  const me = await getCurrentUser();
  let target: { id: string; email: string; lang: Locale | null; verified: boolean } | null = null;
  if (me) {
    target = { id: me.id, email: me.email, lang: me.preferredLanguage, verified: false };
    const [v] = await db.select({ at: schema.users.emailVerifiedAt }).from(schema.users).where(eq(schema.users.id, me.id));
    target.verified = !!v?.at;
  } else {
    const { email } = await body(req, z.object({ email: z.string().trim().toLowerCase().email().max(254) }));
    await limit(`resend-ip:${await clientIp()}`, 10, 3600);
    const [u] = await db.select({ id: schema.users.id, email: schema.users.email, lang: schema.users.preferredLanguage, at: schema.users.emailVerifiedAt, status: schema.users.status })
      .from(schema.users).where(eq(sql`lower(${schema.users.email})`, email));
    if (u && u.status === "active") target = { id: u.id, email: u.email, lang: u.lang, verified: !!u.at };
  }
  if (!target || target.verified) return ok({ ok: true });
  await limit(`resend:${target.id}`, 3, 3600);
  const token = await issueAuthToken(target.id, "email_verification");
  const t = tFor(target.lang ?? DEFAULT_LOCALE);
  await sendEmail(target.email, t("email.verifySubject"), t("email.verifyBody"), { label: t("email.verifyCta"), url: appUrl(`/verify-email?token=${token}`) });
  return ok({ ok: true });
});
