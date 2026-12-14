import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser, HttpError } from "@/lib/api";
import { loadContract, assertStatus } from "@/lib/contracts";
import { audit, notify } from "@/lib/audit";
import { refreshJobCompletion } from "@/lib/jobs";

type Ctx = { params: Promise<{ id: string }> };
/** Client ends the contract as completed (e.g. hourly work finished). */
export const POST = handler<Ctx>(async (_req, { params }) => {
  const user = await requireUser({ roles: ["client"] });
  const { c, role } = await loadContract((await params).id, user);
  if (role !== "client") throw new HttpError(403, "Only the client can complete the contract");
  assertStatus(c, ["active", "revision_requested"], "complete the contract");
  const [pending] = await db.select({ id: schema.workSubmissions.id }).from(schema.workSubmissions)
    .where(and(eq(schema.workSubmissions.contractId, c.id), eq(schema.workSubmissions.status, "submitted")));
  if (pending) throw new HttpError(409, "Review the pending submission first");
  await db.update(schema.contracts).set({ status: "completed", completedAt: new Date() }).where(eq(schema.contracts.id, c.id));
  await audit(user.id, "contract.completed", "contract", c.id);
  await notify(c.freelancerId, "contract.completed", { title: ["notif.contractCompletedTitle", { title: c.title }], body: ["notif.completedByClientBody"] }, `/dashboard/contracts/${c.id}`);
  await refreshJobCompletion(c.jobId);
  return ok({ status: "completed" });
});
