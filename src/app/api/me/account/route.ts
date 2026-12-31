import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser } from "@/lib/api";
import { accountSchema } from "@/lib/validators";
import { assertNoPhone } from "@/lib/no-phone";
import { audit } from "@/lib/audit";

export const GET = handler(async () => {
  const user = await requireUser();
  const [u] = await db.select({
    id: schema.users.id, email: schema.users.email, fullName: schema.users.fullName, phone: schema.users.phone,
    country: schema.users.country, city: schema.users.city, avatarUrl: schema.users.avatarUrl,
    region: schema.users.region, address: schema.users.address, gender: schema.users.gender, dateOfBirth: schema.users.dateOfBirth,
    primaryRole: schema.users.primaryRole, emailVerifiedAt: schema.users.emailVerifiedAt,
  }).from(schema.users).where(eq(schema.users.id, user.id));
  return ok({ account: u });
});

export const PATCH = handler(async (req) => {
  const user = await requireUser();
  const input = await body(req, accountSchema);
  await assertNoPhone({ fullName: input.fullName, city: input.city }); // shown on the public profile; `phone` itself stays private
  // A changed phone number is no longer the one that was checked.
  const [cur] = await db.select({ verified: schema.users.phoneVerifiedNumber }).from(schema.users).where(eq(schema.users.id, user.id));
  const sameAsVerified = !!cur?.verified && (input.phone ?? "").replace(/[\s\-().]/g, "").replace(/^0(?=[79])/, "+251") === cur.verified;
  await db.update(schema.users).set({
    ...(sameAsVerified || !cur?.verified ? {} : { phoneVerifiedAt: null, phoneVerifiedNumber: null }),
    fullName: input.fullName, phone: input.phone ?? null, country: input.country ?? null, city: input.city ?? null,
    ...Object.fromEntries(Object.entries({ region: input.region, address: input.address, gender: input.gender, dateOfBirth: input.dateOfBirth }).filter(([, v]) => v !== undefined)),
  }).where(eq(schema.users.id, user.id));
  await audit(user.id, "user.account_updated", "user", user.id);
  return ok({ ok: true });
});
