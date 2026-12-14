import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, limit, HttpError } from "@/lib/api";
import { disputeSchema } from "@/lib/validators";
import { loadContract, assertStatus } from "@/lib/contracts";
import { audit, notify } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser();
  const { c, role } = await loadContract((await params).id, user);
  if (role === "admin") throw new HttpError(403, "Only the client or freelancer can open a dispute");
  assertStatus(c, ["active", "submitted_for_review", "revision_requested"], "open a dispute");
  await limit(`dispute:${user.id}`, 5, 86400);
  const { reason } = await body(req, disputeSchema);
  const d = await db.transaction(async (tx) => {
    const [row] = await tx.insert(schema.disputes).values({ contractId: c.id, openedBy: user.id, reason }).returning();
    await tx.update(schema.contracts).set({ status: "disputed" }).where(eq(schema.contracts.id, c.id));
    return row;
  });
  await audit(user.id, "dispute.opened", "dispute", d.id, { contractId: c.id });
  const other = role === "client" ? c.freelancerId : c.clientId;
  await notify(other, "dispute.opened", { title: ["notif.disputeOpenedTitle", { title: c.title }], body: ["notif.disputeOpenedBody"] }, `/dashboard/contracts/${c.id}`);
  const admins = await db.select({ id: schema.userRoles.userId }).from(schema.userRoles).where(eq(schema.userRoles.role, "admin"));
  for (const a of admins) await notify(a.id, "dispute.opened", { title: ["notif.disputeNewTitle", { title: c.title }], raw: reason.slice(0, 300) }, "/admin/disputes", false);
  return ok({ dispute: { id: d.id } }, 201);
});
