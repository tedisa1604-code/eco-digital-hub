import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { jobSchema } from "@/lib/validators";
import { getJob } from "@/lib/jobs";
import { resolveSkillIds } from "@/lib/skills";
import { audit } from "@/lib/audit";
import { assertNoPhone } from "@/lib/no-phone";
import { deleteStored } from "@/lib/storage";
import { queueJobAlerts } from "@/lib/job-alerts";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler<Ctx>(async (_req, { params }) => {
  const data = await getJob((await params).id, await getCurrentUser());
  if (!data) throw new HttpError(404, "Job not found");
  return ok(data);
});

async function ownedJob(id: string, userId: string) {
  const data = await getJob(id, { id: userId, roles: [] });
  if (!data || !data.isOwner) throw new HttpError(404, "Job not found");
  return data.job;
}

export const PATCH = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["client"], verified: true });
  const job = await ownedJob((await params).id, user.id);
  if (["closed", "completed", "cancelled", "in_progress"].includes(job.status)) throw new HttpError(409, "Closed jobs can't be edited");
  const input = await body(req, jobSchema);
  await assertNoPhone({ title: input.title, description: input.description, skills: input.skills, screeningQuestions: input.screeningQuestions, workCity: input.workCity, workCountry: input.workCountry });
  const publishNow = input.publish && job.status === "draft";
  await db.transaction(async (tx) => {
    await tx.update(schema.jobs).set({
      categoryId: input.categoryId, title: input.title, description: input.description, projectType: input.projectType,
      budgetMin: input.budgetMin.toFixed(2), budgetMax: input.budgetMax.toFixed(2), currency: input.currency,
      experienceLevel: input.experienceLevel, duration: input.duration, expectedDeliveryDate: input.expectedDeliveryDate ?? null, applicationDeadline: input.applicationDeadline ?? null,
      freelancersNeeded: input.freelancersNeeded, screeningQuestions: input.screeningQuestions,
      workArrangement: input.workArrangement, workCity: input.workArrangement === "remote" ? null : input.workCity ?? null, workCountry: input.workArrangement === "remote" ? null : input.workCountry ?? null,
      ...(publishNow ? { status: "open" as const, publishedAt: new Date() } : {}),
    }).where(eq(schema.jobs.id, job.id));
    const skillIds = await resolveSkillIds(tx, input.skills);
    await tx.delete(schema.jobSkills).where(eq(schema.jobSkills.jobId, job.id));
    if (skillIds.length) await tx.insert(schema.jobSkills).values(skillIds.map((skillId) => ({ jobId: job.id, skillId })));
  });
  await audit(user.id, "job.updated", "job", job.id);
  if (publishNow) queueJobAlerts(job.id);
  return ok({ ok: true });
});

/** Only drafts can be deleted; published jobs are closed instead so history is preserved. */
export const DELETE = handler<Ctx>(async (_req, { params }) => {
  const user = await requireUser({ roles: ["client"] });
  const job = await ownedJob((await params).id, user.id);
  if (job.status !== "draft") throw new HttpError(409, "Published jobs can be closed, not deleted");
  const files = await db.select().from(schema.jobAttachments).where(eq(schema.jobAttachments.jobId, job.id));
  await db.delete(schema.jobs).where(eq(schema.jobs.id, job.id));
  await Promise.all(files.map((f) => deleteStored(f.storageKey)));
  await audit(user.id, "job.deleted", "job", job.id);
  return ok({ ok: true });
});
