import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, limit } from "@/lib/api";
import { phoneStartSchema } from "@/lib/validators";
import { PHONE_CODE, hashPhoneCode, newPhoneCode, normalizePhone, sendSms } from "@/lib/verification";
import { tFor } from "@/i18n/translate";
import { DEFAULT_LOCALE } from "@/i18n/config";

/** Sends a 6-digit code by SMS. Limited per person and per number so it can't be used to spam a phone. */
export const POST = handler(async (req) => {
  const user = await requireUser();
  const phone = normalizePhone((await body(req, phoneStartSchema)).phone);
  await limit(`sms:user:${user.id}`, 5, 3600);
  await limit(`sms:phone:${phone}`, 3, 3600);
  const code = newPhoneCode();
  const values = { phone, codeHash: hashPhoneCode(user.id, code), expiresAt: new Date(Date.now() + PHONE_CODE.minutes * 60_000), attempts: 0, createdAt: new Date() };
  await db.insert(schema.phoneCodes).values({ userId: user.id, ...values }).onConflictDoUpdate({ target: schema.phoneCodes.userId, set: values });
  const [u] = await db.select({ lang: schema.users.preferredLanguage }).from(schema.users).where(eq(schema.users.id, user.id));
  const t = tFor(u?.lang ?? DEFAULT_LOCALE);
  try { await sendSms(phone, t("verify.smsText", { code, n: PHONE_CODE.minutes })); }
  catch (e) { await db.delete(schema.phoneCodes).where(eq(schema.phoneCodes.userId, user.id)); throw e; }
  return ok({ sent: true, phone });
});
