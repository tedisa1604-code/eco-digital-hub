import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { skillsForJobs } from "./jobs";
import { reviewVisibleSql } from "./reputation";

export type FeedJob = {
  id: string; title: string; description: string; projectType: "fixed" | "hourly"; budgetMin: string; budgetMax: string; currency: string;
  experienceLevel: "entry" | "intermediate" | "expert"; duration: string; publishedAt: Date | null; categoryName: string;
  clientCountry: string | null; clientVerified: boolean; workArrangement?: string; workCity?: string | null; featured?: boolean; clientRating: string | null; clientHires: number; proposalCount: number;
  saved: boolean; applied: boolean; skills: string[];
};

/** Job feed for a freelancer. "best": ranked by overlap with their skills and preferred categories. */
export async function freelancerFeed(userId: string, tab: "best" | "recent" | "saved" | "invited", limit = 20): Promise<FeedJob[]> {
  const score = sql`(
      (select count(*) from job_skills js join freelancer_skills fs on fs.skill_id = js.skill_id where js.job_id = j.id and fs.user_id = ${userId}) * 2
    + (select count(*) from freelancer_categories fc where fc.category_id = j.category_id and fc.user_id = ${userId}) * 3)`;
  const where = tab === "saved" ? sql`exists (select 1 from saved_jobs s where s.job_id = j.id and s.user_id = ${userId}) and not j.removed_by_admin`
    : tab === "invited" ? sql`exists (select 1 from invitations i where i.job_id = j.id and i.freelancer_id = ${userId} and i.status = 'pending') and j.status = 'open' and not j.removed_by_admin`
    : sql`j.status = 'open' and not j.removed_by_admin and j.client_id <> ${userId}
        and (j.application_deadline is null or j.application_deadline >= (now() at time zone 'Africa/Addis_Ababa')::date)`;
  const order = tab === "best" ? sql`${score} desc, j.published_at desc` : sql`j.published_at desc nulls last`;
  const res = await db.execute(sql`
    select j.id, j.title, j.description, j.project_type as "projectType", j.budget_min as "budgetMin", j.budget_max as "budgetMax",
      j.currency, j.experience_level as "experienceLevel", j.work_arrangement as "workArrangement", j.work_city as "workCity", coalesce(j.featured_until > now(), false) as featured, j.duration, j.published_at as "publishedAt", c.name as "categoryName",
      u.country as "clientCountry", exists (select 1 from payments pv where pv.payer_id = u.id and pv.status = 'completed') as "clientVerified",
      (select round(avg(r.rating)::numeric, 1)::text from reviews r where r.reviewee_id = u.id and ${reviewVisibleSql("r")}) as "clientRating",
      (select count(*)::int from contracts k where k.client_id = u.id) as "clientHires",
      (select count(*)::int from proposals p where p.job_id = j.id and p.status <> 'withdrawn') as "proposalCount",
      exists (select 1 from saved_jobs s where s.job_id = j.id and s.user_id = ${userId}) as saved,
      exists (select 1 from proposals p where p.job_id = j.id and p.freelancer_id = ${userId} and p.status <> 'withdrawn') as applied
    from jobs j join categories c on c.id = j.category_id join users u on u.id = j.client_id
    where ${where} order by ${order} limit ${limit}`);
  const rows = res.rows as unknown as FeedJob[];
  const skills = await skillsForJobs(rows.map((r) => r.id));
  return rows.map((r) => ({ ...r, publishedAt: r.publishedAt ? new Date(r.publishedAt) : null, skills: skills[r.id] ?? [] }));
}

export const proposalBand = (n: number) => (n < 5 ? "Less than 5" : n < 10 ? "5 to 10" : n < 15 ? "10 to 15" : n < 20 ? "15 to 20" : n < 50 ? "20 to 50" : "50+");
