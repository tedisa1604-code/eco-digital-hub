import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { proposalEditSchema, clientProposalActionSchema } from "@/lib/validators";
import { audit, notify } from "@/lib/audit";
import { assertNoPhone } from "@/lib/no-phone";

type Ctx = { params: Promise<{ id: string }> };

async function load(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "Proposal not found");
  const [row] = await db.select({ p: schema.proposals, job: schema.jobs }).from(schema.proposals)
    .innerJoin(schema.jobs, eq(schema.jobs.id, schema.proposals.jobId)).where(eq(schema.proposals.id, id));
  if (!row) throw new HttpError(404, "Proposal not found");
  return row;
}

export const GET = handler<Ctx>(async (_req, { params }) => {
  const user = await requireUser();
  const { p, job } = await load((await params).id);
  const isClient = job.clientId === user.id;
  if (p.freelancerId !== user.id && !isClient && !user.roles.includes("admin")) throw new HttpError(404, "Proposal not found");
  if (isClient && p.status === "submitted") {
    await db.update(schema.proposals).set({ status: "viewed", viewedAt: new Date() }).where(eq(schema.proposals.id, p.id));
    p.status = "viewed";
  }
  const portfolio = p.portfolioIds.length
    ? await db.query.portfolios.findMany({ where: (t, { inArray }) => inArray(t.id, p.portfolioIds) }) : [];
  return ok({ proposal: p, job: { id: job.id, title: job.title, screeningQuestions: job.screeningQuestions }, portfolio });
});

/** Freelancer edits their proposal, or the client moves it through the pipeline. */
export const PATCH = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser();
  const { p, job } = await load((await params).id);

  if (p.freelancerId === user.id) {
    if (!["submitted", "viewed"].includes(p.status) || job.status !== "open")
      throw new HttpError(409, "This proposal can no longer be edited");
    const input = await body(req, proposalEditSchema);
    await assertNoPhone({ coverLetter: input.coverLetter, answers: input.answers });
    const changes = {
      ...(input.coverLetter ? { coverLetter: input.coverLetter } : {}),
      ...(input.bidAmount ? { bidAmount: input.bidAmount.toFixed(2) } : {}),
      ...(input.deliveryDays ? { deliveryDays: input.deliveryDays } : {}),
      ...(input.answers ? { answers: input.answers.slice(0, job.screeningQuestions.length) } : {}),
    };
    if (!Object.keys(changes).length) throw new HttpError(422, "Nothing to update. You can edit your cover letter, price, delivery time or answers.");
    await db.update(schema.proposals).set(changes).where(eq(schema.proposals.id, p.id));
    await audit(user.id, "proposal.edited", "proposal", p.id);
    return ok({ ok: true });
  }

  if (job.clientId === user.id) {
    const { status } = await body(req, clientProposalActionSchema);
    if (["withdrawn", "accepted", "rejected"].includes(p.status)) throw new HttpError(409, `This proposal is already ${p.status}`, undefined, [`errors.proposalIs_${p.status}`, {}]);
    await db.update(schema.proposals).set({ status, viewedAt: p.viewedAt ?? new Date() }).where(eq(schema.proposals.id, p.id));
    await audit(user.id, `proposal.${status}`, "proposal", p.id);
    const bodyKey = status === "rejected" ? "notif.proposalRejectedBody" : status === "interviewing" ? "notif.proposalInterviewBody" : "notif.proposalShortlistedBody";
    await notify(p.freelancerId, `proposal.${status}`, { title: ["notif.proposalStatusTitle", { status: `$t:labels.proposalStatus.${status}` }], body: [bodyKey, { name: user.fullName, title: job.title }] }, `/dashboard/freelancer/proposals`);
    return ok({ status });
  }
  throw new HttpError(404, "Proposal not found");
});
