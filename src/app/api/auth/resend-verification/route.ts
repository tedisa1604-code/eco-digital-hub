import { handler, ok, limit, requireUser } from "@/lib/api";
import { issueAuthToken } from "@/lib/auth";
import { sendEmail, appUrl } from "@/lib/email";

export const POST = handler(async () => {
  const user = await requireUser();
  if (user.emailVerified) return ok({ ok: true, alreadyVerified: true });
  await limit(`resend:${user.id}`, 3, 3600);
  const token = await issueAuthToken(user.id, "email_verification");
  await sendEmail(user.email, "Verify your Eco Digital Hub email", "Please confirm your email address.",
    { label: "Verify email", url: appUrl(`/verify-email?token=${token}`) });
  return ok({ ok: true });
});
