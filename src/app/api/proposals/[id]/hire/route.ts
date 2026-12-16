import { and, count, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { hireSchema } from "@/lib/validators";
import { ensureConversation } from "@/lib/contracts";
import { audit, notify } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

/** Client hires the freelancer behind a proposal: creates a contract offer the freelancer must accept. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["client"], verified: true });
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "Proposal not found");
  const [row] = await db.select({ p: schema.proposals, job: schema.jobs }).from(schema.proposals)
    .innerJoin(schema.jobs, eq(schema.jobs.id, schema.proposals.jobId)).where(eq(schema.proposals.id, id));
  if (!row || row.job.clientId !== user.id) throw new HttpError(404, "Proposal not found");
  const { p, job } = row;
  if (["withdrawn", "rejected", "accepted"].includes(p.status)) throw new HttpError(409, `This proposal is ${p.status}`, undefined, [`errors.proposalIs_${p.status}`, {}]);
  if (!["open", "paused"].includes(job.status) || job.removedByAdmin) throw new HttpError(409, "This job is no longer hiring");
  const input = await body(req, hireSchema);

  const contract = await db.transaction(async (tx) => {
    const [c] = await tx.insert(schema.contracts).values({
      jobId: job.id, proposalId: p.id, clientId: user.id, freelancerId: p.freelancerId, agencyId: p.agencyId ?? null,
      title: input.title ?? job.title, description: input.description ?? job.description,
      amount: input.amount.toFixed(2), currency: p.currency, paymentType: input.paymentType,
      weeklyHourLimit: input.paymentType === "hourly" ? input.weeklyHourLimit : null,
      startDate: input.startDate ?? null, deadline: input.deadline ?? null,
      deliverables: input.deliverables ?? null, terms: input.terms ?? null,
    }).returning();
    if (input.paymentType === "milestone")
      await tx.insert(schema.milestones).values(input.milestones.map((m, i) => ({
        contractId: c.id, title: m.title, amount: m.amount.toFixed(2), dueDate: m.dueDate ?? null, sortOrder: i })));
    await tx.update(schema.proposals).set({ status: "accepted" }).where(eq(schema.proposals.id, p.id));
    // Close the job automatically once the requested number of freelancers is reached.
    const [{ n }] = await tx.select({ n: count() }).from(schema.contracts)
      .where(and(eq(schema.contracts.jobId, job.id), inArray(schema.contracts.status, ["pending_acceptance", "active", "submitted_for_review", "revision_requested", "completed", "disputed"])));
    if (n >= job.freelancersNeeded) await tx.update(schema.jobs).set({ status: "in_progress" }).where(eq(schema.jobs.id, job.id));
    return c;
  });
  await ensureConversation(user.id, p.freelancerId, job.id);
  await audit(user.id, "contract.offered", "contract", contract.id, { proposalId: p.id, amount: contract.amount, currency: contract.currency });
  await notify(p.freelancerId, "contract.offer", { title: ["notif.offerTitle", { title: contract.title }], body: ["notif.offerBody", { name: user.fullName }] }, `/dashboard/contracts/${contract.id}`);
  return ok({ contract: { id: contract.id, status: contract.status } }, 201);
});
