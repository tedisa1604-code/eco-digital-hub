import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { audit } from "@/lib/audit";
import { canManage, myAgency } from "@/lib/agencies";
import { agencyInput } from "@/lib/validators";
import { assertNoPhone } from "@/lib/no-phone";

/** Owner or manager edits the agency profile. Editing the name removes verification until an admin checks it again. */
export const PATCH = handler(async (req) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const mine = await myAgency(user.id);
  if (!mine || !canManage(mine.role)) throw new HttpError(403, "Only the agency owner or a manager can edit the profile");
  const input = await body(req, agencyInput);
  await assertNoPhone({ name: input.name, tagline: input.tagline, description: input.description, website: input.website });
  const renamed = input.name !== mine.agency.name;
  await db.update(schema.agencies).set({ name: input.name, tagline: input.tagline ?? null, description: input.description ?? null, website: input.website ?? null,
    country: input.country ?? null, city: input.city ?? null, ...(renamed ? { verifiedAt: null } : {}) }).where(eq(schema.agencies.id, mine.agency.id));
  await audit(user.id, "agency.updated", "agency", mine.agency.id, renamed ? { renamed: true } : undefined);
  return ok({ ok: true });
});

/** Owner closes the agency. Past contracts keep their records; members return to working on their own. */
export const DELETE = handler(async () => {
  const user = await requireUser({ roles: ["freelancer"] });
  const mine = await myAgency(user.id);
  if (!mine || mine.role !== "owner") throw new HttpError(403, "Only the owner can close the agency");
  const open = await db.select({ id: schema.contracts.id }).from(schema.contracts).where(and(eq(schema.contracts.agencyId, mine.agency.id),
    inArray(schema.contracts.status, ["pending_acceptance", "active", "submitted_for_review", "revision_requested", "disputed"]))).limit(1);
  if (open.length) throw new HttpError(409, "Finish or close the agency's open contracts first");
  await db.delete(schema.agencies).where(eq(schema.agencies.id, mine.agency.id));
  await audit(user.id, "agency.closed", "agency", mine.agency.id);
  return ok({ ok: true });
});
