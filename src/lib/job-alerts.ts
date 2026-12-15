import "server-only";
import { and, eq, like, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { notify } from "@/lib/audit";

const MAX_ALERTS = 40;

/**
 * Tells freelancers about a newly published job that fits them: those sharing at least one of its skills,
 * or (when it has none in common with anyone) its category. Most shared skills first, at most 40, once per job.
 * Skips the job's own client, deleted or inactive accounts, and freelancers marked as not available.
 */
export async function alertMatchingFreelancers(jobId: string) {
  const [job] = await db.select({ id: schema.jobs.id, title: schema.jobs.title, clientId: schema.jobs.clientId, categoryId: schema.jobs.categoryId, status: schema.jobs.status })
    .from(schema.jobs).where(eq(schema.jobs.id, jobId));
  if (!job || job.status !== "open") return 0;
  const link = `/jobs/${job.id}`;
  const [already] = await db.select({ id: schema.notifications.id }).from(schema.notifications)
    .where(and(eq(schema.notifications.type, "job.match"), like(schema.notifications.link, link))).limit(1);
  if (already) return 0;
  const rows = await db.execute(sql`
    select fp.user_id as id,
           (select count(*) from freelancer_skills fs join job_skills js on js.skill_id = fs.skill_id
             where fs.user_id = fp.user_id and js.job_id = ${job.id})::int as shared,
           exists(select 1 from freelancer_categories fc where fc.user_id = fp.user_id and fc.category_id = ${job.categoryId}) as same_cat
    from freelancer_profiles fp join users u on u.id = fp.user_id
    where u.status = 'active' and u.deleted_at is null and u.id <> ${job.clientId}
      and coalesce(fp.availability::text, '') <> 'unavailable'
    order by shared desc, same_cat desc, fp.updated_at desc`);
  const list = ((rows as unknown as { rows?: unknown[] }).rows ?? (rows as unknown as unknown[])) as { id: string; shared: number; same_cat: boolean }[];
  const picked = list.filter((r) => r.shared > 0 || r.same_cat).slice(0, MAX_ALERTS);
  for (const r of picked)
    await notify(r.id, "job.match", { title: ["notif.jobMatchTitle", { title: job.title }], body: ["notif.jobMatchBody"] }, link);
  return picked.length;
}

/** Fire-and-forget wrapper: publishing a job never waits on or fails because of alerts. */
export function queueJobAlerts(jobId: string) {
  alertMatchingFreelancers(jobId).catch((e) => console.error("[job-alerts:failed]", e instanceof Error ? e.message : e));
}
