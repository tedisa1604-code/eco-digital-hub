import { db, schema } from "@/db";
import { handler, body, ok, requireUser, limit, HttpError } from "@/lib/api";
import { audit } from "@/lib/audit";
import { myAgency } from "@/lib/agencies";
import { agencyInput } from "@/lib/validators";
import { assertNoPhone } from "@/lib/no-phone";



/** A freelancer who isn't already in a team creates an agency and becomes its owner. */
export const POST = handler(async (req) => {
  const user = await requireUser({ roles: ["freelancer"], verified: true });
  await limit(`agency-create:${user.id}`, 5, 86400);
  const input = await body(req, agencyInput);
  await assertNoPhone({ name: input.name, tagline: input.tagline, description: input.description, website: input.website });
  if (await myAgency(user.id)) throw new HttpError(409, "You're already in an agency. Leave it first to start your own.");
  const ag = await db.transaction(async (tx) => {
    const [row] = await tx.insert(schema.agencies).values({ ownerId: user.id, ...input }).returning();
    await tx.insert(schema.agencyMembers).values({ agencyId: row.id, userId: user.id, role: "owner", status: "active", joinedAt: new Date() });
    return row;
  }).catch((e) => { if (String(e?.code) === "23505") throw new HttpError(409, "You already own an agency"); throw e; });
  await audit(user.id, "agency.created", "agency", ag.id);
  return ok({ agency: { id: ag.id } }, 201);
});
