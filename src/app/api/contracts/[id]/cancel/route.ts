import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { cancelSchema } from "@/lib/validators";
import { loadContract, assertStatus } from "@/lib/contracts";
import { audit, notify } from "@/lib/audit";
import { refreshJobCompletion } from "@/lib/jobs";

type Ctx = { params: Promise<{ id: string }> };
/** Client withdraws an offer, or either party ends an ongoing contract. Disputed or finished contracts can't be cancelled. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser();
  const { c, role } = await loadContract((await params).id, user);
  if (role === "admin") throw new HttpError(403, "Admins resolve contracts through disputes");
  if (c.status === "pending_acceptance" && role !== "client") throw new HttpError(409, "Decline the offer instead");
  assertStatus(c, ["pending_acceptance", "active", "submitted_for_review", "revision_requested"], "cancel");
  const { reason } = await body(req, cancelSchema);
  await db.update(schema.contracts).set({ status: "cancelled", cancelledBy: user.id, cancelReason: reason }).where(eq(schema.contracts.id, c.id));
  await audit(user.id, "contract.cancelled", "contract", c.id, { reason });
  await refreshJobCompletion(c.jobId);
  const other = role === "client" ? c.freelancerId : c.clientId;
  await notify(other, "contract.cancelled", { title: ["notif.cancelledTitle", { title: c.title }], body: ["notif.cancelledBody", { name: user.fullName, reason }] }, `/dashboard/contracts/${c.id}`);
  return ok({ status: "cancelled" });
});
