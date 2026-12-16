import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser, HttpError } from "@/lib/api";
import { audit, notify } from "@/lib/audit";
import { myAgency } from "@/lib/agencies";

/** A member or manager leaves the agency (the owner closes it instead). */
export const POST = handler(async () => {
  const user = await requireUser({ roles: ["freelancer"] });
  const mine = await myAgency(user.id);
  if (!mine) throw new HttpError(404, "You're not in an agency");
  if (mine.role === "owner") throw new HttpError(409, "As the owner, close the agency instead");
  await db.update(schema.agencyMembers).set({ status: "left" }).where(and(eq(schema.agencyMembers.agencyId, mine.agency.id), eq(schema.agencyMembers.userId, user.id)));
  await db.update(schema.contracts).set({ assignedTo: null }).where(and(eq(schema.contracts.agencyId, mine.agency.id), eq(schema.contracts.assignedTo, user.id),
    inArray(schema.contracts.status, ["pending_acceptance", "active", "submitted_for_review", "revision_requested"])));
  await audit(user.id, "agency.left", "agency", mine.agency.id);
  await notify(mine.agency.ownerId, "agency.left", { title: ["notif.agencyLeftTitle", { name: user.fullName, agency: mine.agency.name }] }, "/dashboard/agency");
  return ok({ ok: true });
});
