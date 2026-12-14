import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { disputeResolveSchema } from "@/lib/validators";
import { audit, notify } from "@/lib/audit";
import { refreshJobCompletion } from "@/lib/jobs";

type Ctx = { params: Promise<{ id: string }> };
/** Admin moves a dispute to review, or resolves/closes it and sets the contract outcome. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const input = await body(req, disputeResolveSchema);
  const [d] = await db.select().from(schema.disputes).where(eq(schema.disputes.id, (await params).id));
  if (!d) throw new HttpError(404, "Dispute not found");
  if (["resolved", "closed"].includes(d.status)) throw new HttpError(409, "This dispute is already closed");
  const [c] = await db.select().from(schema.contracts).where(eq(schema.contracts.id, d.contractId));
  await db.transaction(async (tx) => {
    await tx.update(schema.disputes).set({ status: input.status, resolution: input.resolution ?? d.resolution,
      ...(input.status !== "under_review" ? { resolvedBy: admin.id } : {}) }).where(eq(schema.disputes.id, d.id));
    if (input.status !== "under_review" && input.contractOutcome)
      await tx.update(schema.contracts).set({ status: input.contractOutcome,
        ...(input.contractOutcome === "completed" ? { completedAt: new Date() } : {}),
        ...(input.contractOutcome === "cancelled" ? { cancelledBy: admin.id, cancelReason: `Dispute resolution: ${input.resolution}` } : {}) })
        .where(eq(schema.contracts.id, c.id));
  });
  await audit(admin.id, `admin.dispute_${input.status}`, "dispute", d.id, { outcome: input.contractOutcome });
  for (const uid of [c.clientId, c.freelancerId])
    await notify(uid, "dispute.update", {
      title: input.status === "under_review" ? ["notif.disputeReviewTitle", { title: c.title }] : ["notif.disputeDecisionTitle", { status: `$t:labels.disputeStatus.${input.status}`, title: c.title }],
      body: input.resolution ? undefined : ["notif.disputeReviewBody"], raw: input.resolution }, `/dashboard/contracts/${c.id}`);
  if (input.contractOutcome) await refreshJobCompletion(c.jobId);
  return ok({ status: input.status });
});
