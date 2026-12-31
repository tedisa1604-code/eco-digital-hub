import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { myAgency, canManage } from "@/lib/agencies";
import { handler, body, ok, requireUser, limit, HttpError } from "@/lib/api";
import { proposalSchema } from "@/lib/validators";
import { getJob, applicationsClosed } from "@/lib/jobs";
import { audit, notify } from "@/lib/audit";
import { assertNoPhone } from "@/lib/no-phone";

type Ctx = { params: Promise<{ id: string }> };

/** Client: list proposals received for their job. */
export const GET = handler<Ctx>(async (_req, { params }) => {
  const user = await requireUser({ roles: ["client", "admin"] });
  const data = await getJob((await params).id, user);
  if (!data || (!data.isOwner && !data.isAdmin)) throw new HttpError(404, "Job not found");
  const p = schema.proposals;
  const rows = await db.select({
    id: p.id, status: p.status, bidAmount: p.bidAmount, currency: p.currency, deliveryDays: p.deliveryDays,
    coverLetter: p.coverLetter, answers: p.answers, createdAt: p.createdAt,
    freelancer: { id: schema.users.id, fullName: schema.users.fullName, country: schema.users.country,
      avatarUrl: schema.users.avatarUrl, title: schema.freelancerProfiles.title, verifiedAt: schema.freelancerProfiles.verifiedAt },
  }).from(p).innerJoin(schema.users, eq(schema.users.id, p.freelancerId))
    .leftJoin(schema.freelancerProfiles, eq(schema.freelancerProfiles.userId, p.freelancerId))
    .where(and(eq(p.jobId, data.job.id), sql`${p.status} <> 'withdrawn'`)).orderBy(desc(p.createdAt));
  return ok({ items: rows });
});

/** Freelancer: submit a proposal. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["freelancer"], verified: true });
  await limit(`proposal:${user.id}`, 40, 86400);
  const data = await getJob((await params).id, user);
  if (!data || data.job.status !== "open" || data.job.removedByAdmin) throw new HttpError(409, "This job isn't accepting proposals");
  if (applicationsClosed(data.job.applicationDeadline)) throw new HttpError(409, "Applications for this job have closed");
  const input = await body(req, proposalSchema);
  await assertNoPhone({ coverLetter: input.coverLetter, answers: input.answers });
  const qs = data.job.screeningQuestions;
  if (qs.length && (input.answers.length < qs.length || input.answers.slice(0, qs.length).some((a) => !a.trim())))
    throw new HttpError(422, "Please answer all screening questions");
  const [profile] = await db.select().from(schema.freelancerProfiles).where(eq(schema.freelancerProfiles.userId, user.id));
  if (!profile?.title) throw new HttpError(409, "Add a professional title to your profile before submitting proposals");
  if (input.portfolioIds.length) {
    const own = await db.select({ id: schema.portfolios.id }).from(schema.portfolios)
      .where(and(eq(schema.portfolios.freelancerId, user.id), inArray(schema.portfolios.id, input.portfolioIds)));
    if (own.length !== new Set(input.portfolioIds).size) throw new HttpError(422, "Invalid portfolio selection");
  }
  const [existing] = await db.select().from(schema.proposals)
    .where(and(eq(schema.proposals.jobId, data.job.id), eq(schema.proposals.freelancerId, user.id)));
  if (existing && existing.status !== "withdrawn") throw new HttpError(409, "You've already submitted a proposal for this job");

  // Sending as an agency: only its owner or a manager can; the contract will then belong to the agency.
  let agencyId: string | null = null;
  if (input.asAgency) {
    const mine = await myAgency(user.id);
    if (!mine || !canManage(mine.role)) throw new HttpError(403, "Only an agency owner or manager can send a proposal as the agency");
    if (mine.role !== "owner") throw new HttpError(409, "Agency proposals are sent by the owner, who signs the contract");
    agencyId = mine.agency.id;
  }
  const values = {
    agencyId,
    coverLetter: input.coverLetter, bidAmount: input.bidAmount.toFixed(2), currency: data.job.currency,
    deliveryDays: input.deliveryDays, answers: input.answers.slice(0, qs.length), portfolioIds: input.portfolioIds,
    status: "submitted" as const, viewedAt: null,
  };
  const [proposal] = existing
    ? await db.update(schema.proposals).set(values).where(eq(schema.proposals.id, existing.id)).returning()
    : await db.insert(schema.proposals).values({ jobId: data.job.id, freelancerId: user.id, ...values }).returning();
  await db.update(schema.invitations).set({ status: "accepted" })
    .where(and(eq(schema.invitations.jobId, data.job.id), eq(schema.invitations.freelancerId, user.id)));
  await audit(user.id, "proposal.submitted", "proposal", proposal.id, { jobId: data.job.id });
  await notify(data.job.clientId, "proposal.new", { title: ["notif.proposalNewTitle", { title: data.job.title }], body: ["notif.proposalNewBody", { name: user.fullName }] }, `/dashboard/client/jobs/${data.job.id}`);
  return ok({ proposal: { id: proposal.id, status: proposal.status } }, 201);
});
