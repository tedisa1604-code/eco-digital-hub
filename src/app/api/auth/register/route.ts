import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, limit, HttpError } from "@/lib/api";
import { registerSchema } from "@/lib/validators";
import { clientIp, createSession, hashPassword, issueAuthToken } from "@/lib/auth";
import { sendEmail, appUrl } from "@/lib/email";
import { audit } from "@/lib/audit";
import { cookieLocale } from "@/i18n/server";
import { tFor } from "@/i18n/translate";

export const POST = handler(async (req) => {
  await limit(`register:${await clientIp()}`, 10, 3600);
  const input = await body(req, registerSchema);
  const [exists] = await db.select({ id: schema.users.id }).from(schema.users)
    .where(eq(sql`lower(${schema.users.email})`, input.email));
  if (exists) throw new HttpError(409, "An account with this email already exists");

  const passwordHash = await hashPassword(input.password);
  const locale = await cookieLocale();
  const user = await db.transaction(async (tx) => {
    const [u] = await tx.insert(schema.users).values({
      email: input.email, passwordHash, fullName: input.fullName, phone: input.phone, country: input.country,
      city: input.city, primaryRole: input.role, termsAcceptedAt: new Date(), marketingConsent: !!input.marketingConsent,
      // Preview-only switch for when no email service is configured yet. Keep off in production.
      emailVerifiedAt: process.env.SKIP_EMAIL_VERIFICATION === "true" ? new Date() : null,
      preferredLanguage: locale,
    }).returning();
    await tx.insert(schema.userRoles).values({ userId: u.id, role: input.role });
    if (input.role === "client") await tx.insert(schema.clientProfiles).values({ userId: u.id });
    else await tx.insert(schema.freelancerProfiles).values({ userId: u.id });
    return u;
  });

  const token = await issueAuthToken(user.id, "email_verification");
  const et = tFor(user.preferredLanguage ?? "en");
  await sendEmail(user.email, et("email.verifySubject"), et("email.verifyWelcome", { name: user.fullName }), { label: et("email.verifyCta"), url: appUrl(`/verify-email?token=${token}`) });
  await audit(user.id, "user.register", "user", user.id, { role: input.role });
  await createSession(user.id);
  return ok({ id: user.id, role: user.primaryRole }, 201);
});
