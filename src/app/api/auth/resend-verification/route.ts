import { handler, ok, limit, requireUser } from "@/lib/api";
import { issueAuthToken } from "@/lib/auth";
import { sendEmail, appUrl } from "@/lib/email";
import { tFor } from "@/i18n/translate";

export const POST = handler(async () => {
  const user = await requireUser();
  if (user.emailVerified) return ok({ ok: true, alreadyVerified: true });
  await limit(`resend:${user.id}`, 3, 3600);
  const token = await issueAuthToken(user.id, "email_verification");
  const t = tFor(user.preferredLanguage ?? "en");
  await sendEmail(user.email, t("email.verifySubject"), t("email.verifyBody"), { label: t("email.verifyCta"), url: appUrl(`/verify-email?token=${token}`) });
  return ok({ ok: true });
});
