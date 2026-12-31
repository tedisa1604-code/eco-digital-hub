import { db, schema } from "@/db";
import { handler, body, ok, requireUser } from "@/lib/api";
import { clientProfileSchema } from "@/lib/validators";
import { assertNoPhone } from "@/lib/no-phone";

export const PUT = handler(async (req) => {
  const user = await requireUser({ roles: ["client"] });
  const input = await body(req, clientProfileSchema);
  await assertNoPhone({ organization: input.organization, hiringNeeds: input.hiringNeeds, industry: input.industry, website: input.website, description: input.description, contactPerson: input.contactPerson });
  const values = { organization: input.organization ?? null, clientType: input.clientType, hiringNeeds: input.hiringNeeds ?? null,
    ...Object.fromEntries(Object.entries({ industry: input.industry, website: input.website, description: input.description, contactPerson: input.contactPerson, orgSize: input.orgSize }).filter(([, v]) => v !== undefined)), };
  await db.insert(schema.clientProfiles).values({ userId: user.id, ...values })
    .onConflictDoUpdate({ target: schema.clientProfiles.userId, set: values });
  return ok({ ok: true });
});
