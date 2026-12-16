import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { audit, notify } from "@/lib/audit";
import { canManage, myAgency } from "@/lib/agencies";

type Ctx = { params: Promise<{ id: string }> };
/** Owner or manager assigns an agency contract to an active team member (or clears it). The client is told who is working on it. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const id = (await params).id;
  const { userId } = await body(req, z.object({ userId: z.string().uuid().nullable() }));
  const mine = await myAgency(user.id);
  const [c] = await db.select().from(schema.contracts).where(eq(schema.contracts.id, id));
  if (!c || !mine || c.agencyId !== mine.agency.id) throw new HttpError(404, "Contract not found");
  if (!canManage(mine.role)) throw new HttpError(403, "Only the owner or a manager can assign work");
  if (["completed", "cancelled"].includes(c.status)) throw new HttpError(409, "This contract is closed");
  let name: string | null = null;
  if (userId) {
    const [mem] = await db.select({ name: schema.users.fullName }).from(schema.agencyMembers).innerJoin(schema.users, eq(schema.users.id, schema.agencyMembers.userId))
      .where(and(eq(schema.agencyMembers.agencyId, mine.agency.id), eq(schema.agencyMembers.userId, userId), eq(schema.agencyMembers.status, "active")));
    if (!mem) throw new HttpError(422, "Choose an active member of your team");
    name = mem.name;
  }
  await db.update(schema.contracts).set({ assignedTo: userId }).where(eq(schema.contracts.id, id));
  await audit(user.id, "agency.assigned", "contract", id, { userId });
  if (userId && userId !== user.id) await notify(userId, "agency.assigned", { title: ["notif.agencyAssignedTitle", { title: c.title }], body: ["notif.agencyAssignedBody", { agency: mine.agency.name }] }, "/dashboard/agency");
  if (name) await notify(c.clientId, "agency.assigned_client", { title: ["notif.agencyAssignedClientTitle", { title: c.title }], body: ["notif.agencyAssignedClientBody", { name, agency: mine.agency.name }] }, `/dashboard/contracts/${id}`);
  return ok({ assignedTo: userId });
});
