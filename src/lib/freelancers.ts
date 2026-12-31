import "server-only";
import { and, asc, desc, eq, gte, lte, ilike, inArray, or, sql, count, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { freelancerQuerySchema } from "./validators";
import { slugify } from "./skills";
import { reviewVisibleSql, reputationFor, reputationOne, categoryAverages } from "./reputation";

export const PAGE_SIZE = 12;
const u = schema.users, fp = schema.freelancerProfiles;

/** Freelancers a visitor can find in one category: the same rules as searchFreelancers. */
export const talentInCategorySql = sql<number>`(select count(*)::int from freelancer_categories fc join users fu on fu.id = fc.user_id
  join freelancer_profiles p on p.user_id = fu.id where fc.category_id = "categories"."id" and fu.status = 'active' and p.title is not null)`;

export async function searchFreelancers(q: z.infer<typeof freelancerQuerySchema>) {
  const where: SQL[] = [eq(u.status, "active"), sql`${fp.title} is not null`];
  if (q.q) {
    const like = `%${q.q.replace(/[%_]/g, "")}%`;
    where.push(or(ilike(fp.title, like), ilike(fp.headline, like), ilike(fp.bio, like), ilike(u.fullName, like),
      sql`exists (select 1 from freelancer_skills fs join skills s on s.id = fs.skill_id where fs.user_id = "users"."id" and s.name ilike ${like})`)!);
  }
  if (q.skill) where.push(sql`exists (select 1 from freelancer_skills fs join skills s on s.id = fs.skill_id where fs.user_id = "users"."id" and (s.slug = ${slugify(q.skill)} or lower(s.name) = ${q.skill.toLowerCase()}))`);
  if (q.category) where.push(sql`exists (select 1 from freelancer_categories fc where fc.user_id = "users"."id" and fc.category_id = ${q.category})`);
  if (q.currency) where.push(eq(fp.rateCurrency, q.currency));
  if (q.minRate != null) where.push(gte(fp.hourlyRate, String(q.minRate)));
  if (q.maxRate != null) where.push(lte(fp.hourlyRate, String(q.maxRate)));
  if (q.country) where.push(ilike(u.country, q.country));
  const order = q.sort === "rate_low" ? asc(fp.hourlyRate) : q.sort === "rate_high" ? desc(fp.hourlyRate)
    : q.sort === "newest" ? desc(u.createdAt) : desc(fp.verifiedAt);

  const [rows, [{ total }]] = await Promise.all([
    db.select({ id: u.id, fullName: u.fullName, country: u.country, city: u.city, avatarUrl: u.avatarUrl,
      title: fp.title, headline: fp.headline, bio: fp.bio, hourlyRate: fp.hourlyRate, rateCurrency: fp.rateCurrency, availability: fp.availability,
      verifiedAt: fp.verifiedAt,
      rating: sql<string | null>`(select round(avg(r.rating)::numeric, 1) from reviews r where r.reviewee_id = "users"."id" and ${reviewVisibleSql("r")})`,
      completedJobs: sql<number>`(select count(*)::int from contracts c where c.freelancer_id = "users"."id" and c.status = 'completed')` })
      .from(u).innerJoin(fp, eq(fp.userId, u.id)).where(and(...where))
      .orderBy(sql`${order} nulls last`, desc(u.id)).limit(PAGE_SIZE).offset((q.page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(u).innerJoin(fp, eq(fp.userId, u.id)).where(and(...where)),
  ]);
  const [skills, reps] = await Promise.all([skillsForUsers(rows.map((r) => r.id)), reputationFor(rows.map((r) => r.id))]);
  return { items: rows.map((r) => ({ ...r, skills: skills[r.id] ?? [], rep: reps[r.id] ?? null })), total, page: q.page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function skillsForUsers(ids: string[]) {
  if (!ids.length) return {} as Record<string, string[]>;
  const rows = await db.select({ userId: schema.freelancerSkills.userId, name: schema.skills.name }).from(schema.freelancerSkills)
    .innerJoin(schema.skills, eq(schema.skills.id, schema.freelancerSkills.skillId)).where(inArray(schema.freelancerSkills.userId, ids));
  return rows.reduce<Record<string, string[]>>((a, r) => ((a[r.userId] ??= []).push(r.name), a), {});
}

export async function getFreelancer(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db.select({ user: { id: u.id, fullName: u.fullName, country: u.country, city: u.city, avatarUrl: u.avatarUrl,
    createdAt: u.createdAt, status: u.status }, profile: fp }).from(u).innerJoin(fp, eq(fp.userId, u.id)).where(eq(u.id, id));
  if (!row || row.user.status !== "active") return null;
  const [skills, portfolio, categories, reviews] = await Promise.all([
    skillsForUsers([id]).then((s) => s[id] ?? []),
    db.query.portfolios.findMany({ where: eq(schema.portfolios.freelancerId, id), orderBy: desc(schema.portfolios.createdAt) }),
    db.select({ id: schema.categories.id, name: schema.categories.name }).from(schema.freelancerCategories)
      .innerJoin(schema.categories, eq(schema.categories.id, schema.freelancerCategories.categoryId)).where(eq(schema.freelancerCategories.userId, id)),
    db.select({ id: schema.reviews.id, rating: schema.reviews.rating, comment: schema.reviews.comment, reply: schema.reviews.reply, createdAt: schema.reviews.createdAt, jobTitle: schema.contracts.title })
      .from(schema.reviews).innerJoin(schema.contracts, eq(schema.contracts.id, schema.reviews.contractId))
      .where(and(eq(schema.reviews.revieweeId, id), reviewVisibleSql("reviews"))).orderBy(desc(schema.reviews.createdAt)).limit(20),
  ]);
  const attachments = portfolio.length ? await db.select().from(schema.portfolioAttachments)
    .where(inArray(schema.portfolioAttachments.portfolioId, portfolio.map((p) => p.id))) : [];
  const [{ completed }] = await db.select({ completed: count() }).from(schema.contracts)
    .where(and(eq(schema.contracts.freelancerId, id), eq(schema.contracts.status, "completed")));
  const [rep, ratings] = await Promise.all([reputationOne(id), categoryAverages(id)]);
  return {
    ...row, skills, categories, reviews, completed, rep, ratings,
    portfolio: portfolio.map((p) => ({ ...p, attachments: attachments.filter((a) => a.portfolioId === p.id)
      .map((a) => ({ id: a.id, fileName: a.fileName, mimeType: a.mimeType })) })),
  };
}
