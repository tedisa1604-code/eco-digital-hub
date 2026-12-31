import "server-only";
import { and, asc, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import type { z } from "zod";
import { db, schema } from "@/db";
import type { serviceQuerySchema } from "./validators";
import { reviewVisibleSql } from "./reputation";

export const MAX_SERVICES = 20;
export const SERVICES_PAGE = 12;
const s = schema.services, u = schema.users, fp = schema.freelancerProfiles;

/** Anyone can see and order these: switched on, not removed, and the freelancer's account is active. */
const visible = and(eq(s.isActive, true), eq(s.removedByAdmin, false), eq(u.status, "active"));
const cols = {
  id: s.id, title: s.title, description: s.description, price: s.price, currency: s.currency, deliveryDays: s.deliveryDays, revisions: s.revisions, updatedAt: s.updatedAt,
  categoryId: s.categoryId, category: schema.categories.name, freelancerId: u.id, freelancer: u.fullName, avatarUrl: u.avatarUrl, country: u.country, verified: sql<boolean>`${fp.verifiedAt} is not null`,
  rating: sql<string | null>`(select round(avg(r.rating)::numeric, 1) from reviews r where r.reviewee_id = "users"."id" and ${reviewVisibleSql("r")})`,
  orders: sql<number>`(select count(*)::int from contracts c where c.service_id = "services"."id" and c.status = 'completed')`,
};
export type ServiceCardData = Awaited<ReturnType<typeof base>>[number];
const base = (where?: SQL, order: SQL = desc(s.createdAt), limit = SERVICES_PAGE, offset = 0) => db.select(cols).from(s)
  .innerJoin(u, eq(u.id, s.freelancerId)).innerJoin(fp, eq(fp.userId, s.freelancerId)).innerJoin(schema.categories, eq(schema.categories.id, s.categoryId))
  .where(and(visible, where)).orderBy(order, desc(s.id)).limit(limit).offset(offset);

export async function searchServices(q: z.infer<typeof serviceQuerySchema>) {
  const like = q.q ? `%${q.q.replace(/[%_\\]/g, "")}%` : null;
  const where = and(like ? or(ilike(s.title, like), ilike(s.description, like), ilike(u.fullName, like)) : undefined, q.category ? eq(s.categoryId, q.category) : undefined);
  // Birr and dollar prices can't be compared, so sorting by price keeps each currency together (birr first).
  const order = q.sort === "price_low" ? sql`${s.currency}, ${s.price} asc` : q.sort === "price_high" ? sql`${s.currency}, ${s.price} desc` : desc(s.createdAt);
  const [items, [{ total }]] = await Promise.all([base(where, order, SERVICES_PAGE, (q.page - 1) * SERVICES_PAGE),
    db.select({ total: count() }).from(s).innerJoin(u, eq(u.id, s.freelancerId)).innerJoin(fp, eq(fp.userId, s.freelancerId)).where(and(visible, where))]);
  return { items, total, page: q.page, pages: Math.max(1, Math.ceil(total / SERVICES_PAGE)) };
}
export const servicesOf = (freelancerId: string) => base(eq(s.freelancerId, freelancerId), asc(s.price), MAX_SERVICES);
export const latestServices = (n: number) => base(undefined, desc(s.createdAt), n);

/** One service. Its owner and admins also see it while it is paused or removed. */
export async function getService(id: string, viewer: { id: string; roles: string[] } | null) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db.select({ ...cols, isActive: s.isActive, removed: s.removedByAdmin, status: u.status }).from(s)
    .innerJoin(u, eq(u.id, s.freelancerId)).innerJoin(fp, eq(fp.userId, s.freelancerId)).innerJoin(schema.categories, eq(schema.categories.id, s.categoryId)).where(eq(s.id, id));
  if (!row) return null;
  const open = row.isActive && !row.removed && row.status === "active";
  return open || viewer?.id === row.freelancerId || viewer?.roles.includes("admin") ? { ...row, open } : null;
}

/** Freelancers who fit a job best and haven't applied or been invited: most shared skills first, then the same category. */
export async function suggestFreelancers(jobId: string, limit = 5) {
  const res = await db.execute(sql`
    select * from (select u.id, u.full_name as name, u.avatar_url as "avatarUrl", p.title, p.verified_at is not null as verified,
      (select count(*)::int from freelancer_skills fs join job_skills js on js.skill_id = fs.skill_id where fs.user_id = u.id and js.job_id = j.id) as shared,
      exists (select 1 from freelancer_categories fc where fc.user_id = u.id and fc.category_id = j.category_id) as "sameCategory",
      (select round(avg(r.rating)::numeric, 1)::text from reviews r where r.reviewee_id = u.id and ${reviewVisibleSql("r")}) as rating
    from jobs j cross join users u join freelancer_profiles p on p.user_id = u.id
    where j.id = ${jobId} and u.status = 'active' and u.deleted_at is null and u.id <> j.client_id and coalesce(p.title, '') <> '' and p.availability <> 'unavailable'
      and not exists (select 1 from proposals x where x.job_id = j.id and x.freelancer_id = u.id)
      and not exists (select 1 from invitations i where i.job_id = j.id and i.freelancer_id = u.id)
      and not exists (select 1 from user_blocks b where (b.blocker_id = u.id and b.blocked_id = j.client_id) or (b.blocker_id = j.client_id and b.blocked_id = u.id))) f
    where shared > 0 or "sameCategory" order by shared desc, "sameCategory" desc, verified desc, rating desc nulls last, name limit ${limit}`);
  return res.rows as unknown as { id: string; name: string; avatarUrl: string | null; title: string; verified: boolean; shared: number; sameCategory: boolean; rating: string | null }[];
}
