import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { audit, notify } from "@/lib/audit";
import { canManage, myAgency } from "@/lib/agencies";

type Ctx = { params: Promise<{ userId: string }> };
/** Owner changes a member's role or removes them; a manager can remove members (not managers) and cancel invitations. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const target = (await params).userId;
  const mine = await myAgency(user.id);
  if (!mine || !canManage(mine.role)) throw new HttpError(403, "Only the agency owner or a manager can manage the team");
  const input = await body(req, z.discriminatedUnion("action", [z.object({ action: z.literal("remove") }), z.object({ action: z.literal("role"), role: z.enum(["manager", "member"]) })]));
  if (target === user.id) throw new HttpError(409, "You can't change your own place in the team");
  const [t] = await db.select().from(schema.agencyMembers).where(and(eq(schema.agencyMembers.agencyId, mine.agency.id), eq(schema.agencyMembers.userId, target)));
  if (!t || !["active", "invited"].includes(t.status)) throw new HttpError(404, "Not in your team");
  if (t.role === "owner") throw new HttpError(409, "The owner can't be removed");
  if (mine.role !== "owner" && (t.role === "manager" || input.action === "role")) throw new HttpError(403, "Only the owner can do that");
  if (input.action === "role") {
    if (t.status !== "active") throw new HttpError(409, "They need to accept the invitation first");
    await db.update(schema.agencyMembers).set({ role: input.role }).where(and(eq(schema.agencyMembers.agencyId, mine.agency.id), eq(schema.agencyMembers.userId, target)));
  } else {
    await db.update(schema.agencyMembers).set({ status: "removed" }).where(and(eq(schema.agencyMembers.agencyId, mine.agency.id), eq(schema.agencyMembers.userId, target)));
    // Unassign them from the agency's open contracts so the owner can reassign the work.
    await db.update(schema.contracts).set({ assignedTo: null }).where(and(eq(schema.contracts.agencyId, mine.agency.id), eq(schema.contracts.assignedTo, target),
      inArray(schema.contracts.status, ["pending_acceptance", "active", "submitted_for_review", "revision_requested"])));
    if (t.status === "active") await notify(target, "agency.removed", { title: ["notif.agencyRemovedTitle", { name: mine.agency.name }] }, "/dashboard/agency");
  }
  await audit(user.id, `agency.member_${input.action}`, "agency", mine.agency.id, { userId: target, ...(input.action === "role" ? { role: input.role } : {}) });
  return ok({ ok: true });
});
