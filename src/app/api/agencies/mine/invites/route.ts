import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, limit, HttpError } from "@/lib/api";
import { audit, notify } from "@/lib/audit";
import { canManage, myAgency } from "@/lib/agencies";

/**
 * Invite a freelancer by the email they signed up with. The answer is the same whether or not the address has an
 * account, so this can't be used to find out who is registered.
 */
export const POST = handler(async (req) => {
  const user = await requireUser({ roles: ["freelancer"], verified: true });
  await limit(`agency-invite:${user.id}`, 30, 86400);
  const mine = await myAgency(user.id);
  if (!mine || !canManage(mine.role)) throw new HttpError(403, "Only the agency owner or a manager can invite people");
  const { email, role } = await body(req, z.object({ email: z.string().trim().email().max(254), role: z.enum(["manager", "member"]).default("member") }));
  if (role === "manager" && mine.role !== "owner") throw new HttpError(403, "Only the owner can invite managers");
  const [u] = await db.select({ id: schema.users.id }).from(schema.users)
    .innerJoin(schema.userRoles, and(eq(schema.userRoles.userId, schema.users.id), eq(schema.userRoles.role, "freelancer")))
    .where(and(sql`lower(${schema.users.email}) = ${email.toLowerCase()}`, eq(schema.users.status, "active"), sql`${schema.users.deletedAt} is null`));
  if (u && u.id !== user.id) {
    const [existing] = await db.select({ status: schema.agencyMembers.status }).from(schema.agencyMembers)
      .where(and(eq(schema.agencyMembers.agencyId, mine.agency.id), eq(schema.agencyMembers.userId, u.id)));
    if (existing?.status !== "active") {
      await db.insert(schema.agencyMembers).values({ agencyId: mine.agency.id, userId: u.id, role, status: "invited", invitedBy: user.id })
        .onConflictDoUpdate({ target: [schema.agencyMembers.agencyId, schema.agencyMembers.userId], set: { role, status: "invited", invitedBy: user.id } });
      await notify(u.id, "agency.invited", { title: ["notif.agencyInvitedTitle", { name: mine.agency.name }], body: ["notif.agencyInvitedBody", { who: user.fullName }] }, "/dashboard/agency");
      await audit(user.id, "agency.invited", "agency", mine.agency.id, { userId: u.id, role });
    }
  }
  return ok({ ok: true });
});
