import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { phoneCodeSchema } from "@/lib/validators";
import { PHONE_CODE, hashPhoneCode } from "@/lib/verification";
import { audit } from "@/lib/audit";

/** Checks the code. Five wrong tries (or ten minutes) and a new code is needed. */
export const POST = handler(async (req) => {
  const user = await requireUser();
  const { code } = await body(req, phoneCodeSchema);
  const [row] = await db.select().from(schema.phoneCodes).where(eq(schema.phoneCodes.userId, user.id));
  if (!row || row.expiresAt < new Date() || row.attempts >= PHONE_CODE.attempts) throw new HttpError(410, "This code has expired. Send a new one.");
  if (row.codeHash !== hashPhoneCode(user.id, code)) {
    await db.update(schema.phoneCodes).set({ attempts: sql`${schema.phoneCodes.attempts} + 1` }).where(eq(schema.phoneCodes.userId, user.id));
    throw new HttpError(422, "That code isn't right");
  }
  await db.transaction(async (tx) => {
    await tx.update(schema.users).set({ phone: row.phone, phoneVerifiedAt: new Date(), phoneVerifiedNumber: row.phone }).where(eq(schema.users.id, user.id));
    await tx.delete(schema.phoneCodes).where(eq(schema.phoneCodes.userId, user.id));
  });
  await audit(user.id, "user.phone_verified", "user", user.id, { method: "sms" });
  return ok({ verified: true, phone: row.phone });
});
