import { db, schema } from "@/db";
import { handler, body, ok, requireUser, limit, HttpError } from "@/lib/api";
import { jobSchema, jobQuerySchema } from "@/lib/validators";
import { searchJobs } from "@/lib/jobs";
import { resolveSkillIds } from "@/lib/skills";
import { audit } from "@/lib/audit";
import { assertNoPhone } from "@/lib/no-phone";
import { eq, and } from "drizzle-orm";
import { queueJobAlerts } from "@/lib/job-alerts";

export const GET = handler(async (req) => {
  const q = jobQuerySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  return ok(await searchJobs(q));
});

export const POST = handler(async (req) => {
  const user = await requireUser({ roles: ["client"] });
  await limit(`jobpost:${user.id}`, 20, 86400);
  const input = await body(req, jobSchema);
  await assertNoPhone({ title: input.title, description: input.description, skills: input.skills, screeningQuestions: input.screeningQuestions, workCity: input.workCity, workCountry: input.workCountry });
  // Unverified clients may save drafts; publishing needs a verified email.
  if (input.publish && !user.emailVerified) throw new HttpError(403, "Please verify your email address before publishing. You can save this job as a draft for now.");
  const [cat] = await db.select().from(schema.categories).where(and(eq(schema.categories.id, input.categoryId), eq(schema.categories.isActive, true)));
  if (!cat) throw new HttpError(422, "Choose a valid category");
  const job = await db.transaction(async (tx) => {
    const [j] = await tx.insert(schema.jobs).values({
      clientId: user.id, categoryId: input.categoryId, title: input.title, description: input.description,
      projectType: input.projectType, budgetMin: input.budgetMin.toFixed(2), budgetMax: input.budgetMax.toFixed(2),
      currency: input.currency, experienceLevel: input.experienceLevel, duration: input.duration,
      expectedDeliveryDate: input.expectedDeliveryDate ?? null, applicationDeadline: input.applicationDeadline ?? null, freelancersNeeded: input.freelancersNeeded,
      screeningQuestions: input.screeningQuestions,
      workArrangement: input.workArrangement, workCity: input.workArrangement === "remote" ? null : input.workCity ?? null, workCountry: input.workArrangement === "remote" ? null : input.workCountry ?? null,
      status: input.publish ? "open" : "draft", publishedAt: input.publish ? new Date() : null,
    }).returning();
    const skillIds = await resolveSkillIds(tx, input.skills);
    if (skillIds.length) await tx.insert(schema.jobSkills).values(skillIds.map((skillId) => ({ jobId: j.id, skillId })));
    return j;
  });
  await audit(user.id, input.publish ? "job.published" : "job.drafted", "job", job.id);
  if (input.publish) queueJobAlerts(job.id);
  return ok({ job: { id: job.id, status: job.status } }, 201);
});
