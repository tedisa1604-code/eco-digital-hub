import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

/** Account fields safe to send to the browser (never the password hash or internal flags). */
export async function loadAccount(userId: string) {
  const u = schema.users;
  const [row] = await db.select({ id: u.id, email: u.email, fullName: u.fullName, phone: u.phone, country: u.country, city: u.city,
    region: u.region, address: u.address, gender: u.gender, dateOfBirth: u.dateOfBirth, avatarUrl: u.avatarUrl,
    emailVerifiedAt: u.emailVerifiedAt, createdAt: u.createdAt, preferredLanguage: u.preferredLanguage }).from(u).where(eq(u.id, userId));
  return row;
}

export async function loadFreelancer(userId: string) {
  const [p] = await db.select().from(schema.freelancerProfiles).where(eq(schema.freelancerProfiles.userId, userId));
  const skills = (await db.select({ name: schema.skills.name }).from(schema.freelancerSkills)
    .innerJoin(schema.skills, eq(schema.skills.id, schema.freelancerSkills.skillId)).where(eq(schema.freelancerSkills.userId, userId))).map((s) => s.name);
  const categoryIds = (await db.select({ id: schema.freelancerCategories.categoryId }).from(schema.freelancerCategories)
    .where(eq(schema.freelancerCategories.userId, userId))).map((c) => c.id);
  const portfolio = await db.select({ id: schema.portfolios.id }).from(schema.portfolios).where(eq(schema.portfolios.freelancerId, userId));
  return { profile: p, skills, categoryIds, portfolioCount: portfolio.length };
}

/** Weighted completeness of a freelancer profile, 0–100. `missing` holds translation keys. */
export function completion(u: { avatarUrl: string | null; phone: string | null; country: string | null; emailVerifiedAt: Date | null },
  f: Awaited<ReturnType<typeof loadFreelancer>>) {
  const p = f.profile;
  const checks: [boolean, number, string][] = [
    [!!p?.title, 10, "completion.title"], [!!p?.headline, 5, "completion.headline"], [!!p?.bio && p.bio.length >= 50, 15, "completion.bio"],
    [f.skills.length >= 3, 15, "completion.skills"], [!!p?.hourlyRate, 10, "completion.rate"], [!!u.avatarUrl, 10, "completion.photo"],
    [f.portfolioCount > 0, 10, "completion.portfolio"], [!!p?.experience, 5, "completion.experience"], [!!p?.education, 5, "completion.education"],
    [(p?.languages.length ?? 0) > 0, 5, "completion.languages"], [!!u.emailVerifiedAt, 5, "completion.email"], [!!u.phone && !!u.country, 5, "completion.contact"],
  ];
  return { pct: checks.reduce((s, [ok, w]) => s + (ok ? w : 0), 0), missing: checks.filter(([ok]) => !ok).map(([, , l]) => l) };
}
