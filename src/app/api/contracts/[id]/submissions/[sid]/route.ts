import { and, eq, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { submissionReviewSchema } from "@/lib/validators";
import { loadContract, assertStatus } from "@/lib/contracts";
import { audit, notify } from "@/lib/audit";
import { milestoneIsFunded } from "@/lib/payments/service";
import { refreshJobCompletion } from "@/lib/jobs";

type Ctx = { params: Promise<{ id: string; sid: string }> };
/** Client approves submitted work or requests a revision. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["client"] });
  const { id, sid } = await params;
  const { c, role } = await loadContract(id, user);
  if (role !== "client") throw new HttpError(403, "Only the client can review work");
  assertStatus(c, ["submitted_for_review"], "review work");
  const [s] = await db.select().from(schema.workSubmissions).where(and(eq(schema.workSubmissions.id, sid), eq(schema.workSubmissions.contractId, c.id)));
  if (!s || s.status !== "submitted") throw new HttpError(404, "Submission not found or already reviewed");
  const { approve, feedback } = await body(req, submissionReviewSchema);

  const funded = s.milestoneId ? await milestoneIsFunded(s.milestoneId) : false;
  const next = await db.transaction(async (tx) => {
    await tx.update(schema.workSubmissions).set({ status: approve ? "approved" : "revision_requested", clientFeedback: feedback ?? null })
      .where(eq(schema.workSubmissions.id, s.id));
    // Changes requested on hourly work: the diary entries come back so the freelancer can correct and resend them.
    if (!approve) await tx.update(schema.timeEntries).set({ submissionId: null }).where(eq(schema.timeEntries.submissionId, s.id));
    if (s.milestoneId) await tx.update(schema.milestones).set({ status: approve ? "approved" : funded ? "funded" : "pending" }).where(eq(schema.milestones.id, s.milestoneId));
    let status: typeof c.status = approve ? "active" : "revision_requested";
    if (approve && c.paymentType === "fixed") status = "completed";
    if (approve && c.paymentType === "milestone") {
      const open = await tx.select({ id: schema.milestones.id }).from(schema.milestones)
        .where(and(eq(schema.milestones.contractId, c.id), ne(schema.milestones.status, "approved"), ne(schema.milestones.status, "paid")));
      if (!open.length) status = "completed";
    }
    await tx.update(schema.contracts).set({ status, ...(status === "completed" ? { completedAt: new Date() } : {}) }).where(eq(schema.contracts.id, c.id));
    return status;
  });
  await audit(user.id, approve ? "contract.work_approved" : "contract.revision_requested", "contract", c.id, { submissionId: s.id });
  await notify(c.freelancerId, approve ? "contract.work_approved" : "contract.revision_requested", {
    title: [approve ? (next === "completed" ? "notif.contractCompletedTitle" : "notif.workApprovedTitle") : "notif.revisionTitle", { title: c.title }],
    body: feedback ? undefined : [approve ? "notif.workApprovedBody" : "notif.revisionBody"], raw: feedback }, `/dashboard/contracts/${c.id}`);
  if (next === "completed") await notify(c.clientId, "contract.completed", { title: ["notif.contractCompletedTitle", { title: c.title }], body: ["notif.leaveReviewBody"] }, `/dashboard/contracts/${c.id}`, false);
  if (next === "completed") await refreshJobCompletion(c.jobId);
  return ok({ contractStatus: next });
});
