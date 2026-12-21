import "server-only";
import { and, desc, asc, eq, gte, lte, sql, ilike, inArray, count, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { jobQuerySchema } from "./validators";
import { reviewVisibleSql } from "./reputation";

export const PAGE_SIZE = 12;
export type JobQuery = z.infer<typeof jobQuerySchema>;

/** Open jobs a visitor can find in one category: the same rules as searchJobs, so counts always match the results page. */
export const openJobsInCategorySql = sql<number>`(select count(*)::int from jobs j where j.category_id = "categories"."id" and j.status = 'open' and not j.removed_by_admin
  and (j.application_deadline is null or j.application_deadline >= (now() at time zone 'Africa/Addis_Ababa')::date))`;

/** Public job search: only open, non-removed jobs. */
export async function searchJobs(q: JobQuery) {
  const j = schema.jobs;
  // Jobs past their application deadline drop out of search (Addis Ababa date).
  const where: SQL[] = [eq(j.status, "open"), eq(j.removedByAdmin, false),
    sql`(${j.applicationDeadline} is null or ${j.applicationDeadline} >= (now() at time zone 'Africa/Addis_Ababa')::date)`];
  if (q.q) where.push(sql`to_tsvector('english', ${j.title} || ' ' || ${j.description}) @@ websearch_to_tsquery('english', ${q.q})`);
  if (q.category) where.push(eq(j.categoryId, q.category));
  if (q.type) where.push(eq(j.projectType, q.type));
  if (q.experience) where.push(eq(j.experienceLevel, q.experience));
  if (q.duration) where.push(eq(j.duration, q.duration));
  if (q.currency) where.push(eq(j.currency, q.currency));
  if (q.minBudget != null) where.push(gte(j.budgetMax, String(q.minBudget)));
  if (q.maxBudget != null) where.push(lte(j.budgetMin, String(q.maxBudget)));
  if (q.country) where.push(ilike(schema.users.country, q.country));
  if (q.skill) where.push(sql`exists (select 1 from job_skills js join skills s on s.id = js.skill_id where js.job_id = "jobs"."id" and s.name ilike ${"%" + q.skill.replace(/[%_\\]/g, "") + "%"})`);
  if (q.work) where.push(eq(j.workArrangement, q.work));
  if (q.city) where.push(sql`${j.workCity} ilike ${"%" + q.city.replace(/[%_\\]/g, "") + "%"}`);
  const order = q.sort === "budget_high" ? desc(j.budgetMax) : q.sort === "budget_low" ? asc(j.budgetMin) : desc(j.publishedAt);

  const base = db.select({
    id: j.id, title: j.title, description: j.description, projectType: j.projectType, budgetMin: j.budgetMin,
    budgetMax: j.budgetMax, currency: j.currency, experienceLevel: j.experienceLevel, duration: j.duration,
    publishedAt: j.publishedAt, categoryName: schema.categories.name, clientCountry: schema.users.country,
    proposalCount: sql<number>`(select count(*)::int from proposals p where p.job_id = "jobs"."id" and p.status <> 'withdrawn')`,
    workArrangement: j.workArrangement, workCity: j.workCity, featured: sql<boolean>`coalesce(${j.featuredUntil} > now(), false)`,
    clientVerified: sql<boolean>`exists (select 1 from payments pv where pv.payer_id = "jobs"."client_id" and pv.status = 'completed')`,
  }).from(j)
    .innerJoin(schema.categories, eq(schema.categories.id, j.categoryId))
    .innerJoin(schema.users, eq(schema.users.id, j.clientId))
    .where(and(...where));

  const [rows, [{ total }]] = await Promise.all([
    // Admin-featured jobs come first while their feature period lasts.
    base.orderBy(sql`coalesce(${j.featuredUntil} > now(), false) desc`, order, desc(j.id)).limit(PAGE_SIZE).offset((q.page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(j).innerJoin(schema.users, eq(schema.users.id, j.clientId)).where(and(...where)),
  ]);
  const skills = await skillsForJobs(rows.map((r) => r.id));
  return { items: rows.map((r) => ({ ...r, skills: skills[r.id] ?? [] })), total, page: q.page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function skillsForJobs(ids: string[]) {
  if (!ids.length) return {} as Record<string, string[]>;
  const rows = await db.select({ jobId: schema.jobSkills.jobId, name: schema.skills.name }).from(schema.jobSkills)
    .innerJoin(schema.skills, eq(schema.skills.id, schema.jobSkills.skillId)).where(inArray(schema.jobSkills.jobId, ids));
  return rows.reduce<Record<string, string[]>>((acc, r) => ((acc[r.jobId] ??= []).push(r.name), acc), {});
}

/** Single job with visibility rules applied. Returns null when the viewer may not see it. */
export async function getJob(id: string, viewer: { id: string; roles: string[] } | null) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const job = await db.query.jobs.findFirst({ where: eq(schema.jobs.id, id) });
  if (!job) return null;
  const isOwner = viewer?.id === job.clientId;
  const isAdmin = !!viewer?.roles.includes("admin");
  if (!isOwner && !isAdmin && (job.status === "draft" || job.removedByAdmin)) return null;
  const [category] = await db.select().from(schema.categories).where(eq(schema.categories.id, job.categoryId));
  const [client] = await db.select({ id: schema.users.id, fullName: schema.users.fullName, country: schema.users.country,
    city: schema.users.city, createdAt: schema.users.createdAt, emailVerifiedAt: schema.users.emailVerifiedAt })
    .from(schema.users).where(eq(schema.users.id, job.clientId));
  const attachments = await db.select({ id: schema.jobAttachments.id, fileName: schema.jobAttachments.fileName, sizeBytes: schema.jobAttachments.sizeBytes })
    .from(schema.jobAttachments).where(eq(schema.jobAttachments.jobId, id));
  const skills = (await skillsForJobs([id]))[id] ?? [];
  const [{ proposals }] = await db.select({ proposals: count() }).from(schema.proposals)
    .where(and(eq(schema.proposals.jobId, id), sql`${schema.proposals.status} <> 'withdrawn'`));
  const [{ clientJobs }] = await db.select({ clientJobs: count() }).from(schema.jobs)
    .where(and(eq(schema.jobs.clientId, job.clientId), sql`${schema.jobs.status} <> 'draft'`));
  const [cr] = await db.select({ avg: sql<string | null>`round(avg(${schema.reviews.rating})::numeric, 1)`, n: count() }).from(schema.reviews)
    .where(and(eq(schema.reviews.revieweeId, job.clientId), reviewVisibleSql("reviews")));
  const [{ hires }] = await db.select({ hires: count() }).from(schema.contracts).where(eq(schema.contracts.clientId, job.clientId));
  // "Payment verified" = this client has at least one payment confirmed by the provider or by an admin's bank check.
  const [{ paid }] = await db.select({ paid: count() }).from(schema.payments).where(and(eq(schema.payments.payerId, job.clientId), eq(schema.payments.status, "completed")));
  return { job, category, client, attachments, skills, proposals, clientJobs, isOwner, isAdmin, clientRating: cr, clientHires: hires, clientPaymentVerified: paid > 0 };
}

/** True when a job's application deadline (if any) has passed, in Addis Ababa time. */
export function applicationsClosed(deadline: string | null | undefined) {
  if (!deadline) return false;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Addis_Ababa" }).format(new Date());
  return deadline < today;
}

/**
 * Marks a hired job "completed" once every contract on it has ended and at least one was completed.
 * Called after a contract completes (client marks complete, final milestone approved, or dispute resolved).
 */
export async function refreshJobCompletion(jobId: string | null | undefined) {
  if (!jobId) return;
  const rows = await db.select({ status: schema.contracts.status }).from(schema.contracts).where(eq(schema.contracts.jobId, jobId));
  if (!rows.length) return;
  const ended = rows.every((r) => r.status === "completed" || r.status === "cancelled");
  if (ended && rows.some((r) => r.status === "completed"))
    await db.update(schema.jobs).set({ status: "completed" }).where(and(eq(schema.jobs.id, jobId), inArray(schema.jobs.status, ["in_progress", "closed"])));
  // Every hire fell through (offers declined or contracts cancelled): the job goes back to hiring so the client can choose someone else.
  else if (rows.every((r) => r.status === "cancelled"))
    await db.update(schema.jobs).set({ status: "open" }).where(and(eq(schema.jobs.id, jobId), eq(schema.jobs.status, "in_progress")));
}
