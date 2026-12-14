import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { respondSchema } from "@/lib/validators";
import { loadContract, assertStatus } from "@/lib/contracts";
import { audit, notify } from "@/lib/audit";
import { refreshJobCompletion } from "@/lib/jobs";

type Ctx = { params: Promise<{ id: string }> };
/** Freelancer accepts or declines a contract offer. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const { c, role } = await loadContract((await params).id, user);
  if (role !== "freelancer") throw new HttpError(403, "Only the hired freelancer can respond to this offer");
  assertStatus(c, ["pending_acceptance"], "respond");
  const { accept, reason } = await body(req, respondSchema);
  await db.update(schema.contracts).set(accept
    ? { status: "active", acceptedAt: new Date(), startDate: c.startDate ?? new Date().toISOString().slice(0, 10) }
    : { status: "cancelled", cancelledBy: user.id, cancelReason: reason ?? "Declined by freelancer" })
    .where(eq(schema.contracts.id, c.id));
  await audit(user.id, accept ? "contract.accepted" : "contract.declined", "contract", c.id);
  if (!accept) await refreshJobCompletion(c.jobId);
  await notify(c.clientId, accept ? "contract.accepted" : "contract.declined", {
    title: [accept ? "notif.acceptedTitle" : "notif.declinedTitle", { title: c.title }],
    body: [accept ? "notif.acceptedBody" : "notif.declinedBody", { name: user.fullName }], raw: !accept && reason ? reason : null }, `/dashboard/contracts/${c.id}`);
  return ok({ status: accept ? "active" : "cancelled" });
});
