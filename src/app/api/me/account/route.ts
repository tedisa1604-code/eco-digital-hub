import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser } from "@/lib/api";
import { accountSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";

export const GET = handler(async () => {
  const user = await requireUser();
  const [u] = await db.select({
    id: schema.users.id, email: schema.users.email, fullName: schema.users.fullName, phone: schema.users.phone,
    country: schema.users.country, city: schema.users.city, avatarUrl: schema.users.avatarUrl,
    primaryRole: schema.users.primaryRole, emailVerifiedAt: schema.users.emailVerifiedAt,
  }).from(schema.users).where(eq(schema.users.id, user.id));
  return ok({ account: u });
});

export const PATCH = handler(async (req) => {
  const user = await requireUser();
  const input = await body(req, accountSchema);
  await db.update(schema.users).set({
    fullName: input.fullName, phone: input.phone ?? null, country: input.country ?? null, city: input.city ?? null,
  }).where(eq(schema.users.id, user.id));
  await audit(user.id, "user.account_updated", "user", user.id);
  return ok({ ok: true });
});
