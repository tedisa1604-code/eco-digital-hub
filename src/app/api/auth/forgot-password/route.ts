import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, limit } from "@/lib/api";
import { forgotSchema } from "@/lib/validators";
import { clientIp, issueAuthToken } from "@/lib/auth";
import { sendEmail, appUrl } from "@/lib/email";
import { audit } from "@/lib/audit";
import { tFor } from "@/i18n/translate";
import { DEFAULT_LOCALE } from "@/i18n/config";

export const POST = handler(async (req) => {
  const { email } = await body(req, forgotSchema);
  await limit(`forgot:ip:${await clientIp()}`, 10, 3600);
  await limit(`forgot:email:${email}`, 3, 3600);
  const [u] = await db.select().from(schema.users).where(eq(sql`lower(${schema.users.email})`, email));
  if (u && u.status === "active") {
    const token = await issueAuthToken(u.id, "password_reset");
    const t = tFor(u.preferredLanguage ?? DEFAULT_LOCALE);
    await sendEmail(u.email, t("email.resetSubject"), t("email.resetBody"), { label: t("email.resetCta"), url: appUrl(`/reset-password?token=${token}`) });
    await audit(u.id, "auth.password_reset_requested", "user", u.id);
  }
  // Same response either way so accounts can't be enumerated.
  return ok({ ok: true });
});
