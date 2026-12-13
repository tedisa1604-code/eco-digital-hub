import { db, schema } from "@/db";
import { handler, body, ok, requireUser } from "@/lib/api";
import { clientProfileSchema } from "@/lib/validators";

export const PUT = handler(async (req) => {
  const user = await requireUser({ roles: ["client"] });
  const input = await body(req, clientProfileSchema);
  const values = { organization: input.organization ?? null, clientType: input.clientType, hiringNeeds: input.hiringNeeds ?? null };
  await db.insert(schema.clientProfiles).values({ userId: user.id, ...values })
    .onConflictDoUpdate({ target: schema.clientProfiles.userId, set: values });
  return ok({ ok: true });
});
