import "server-only";
import { and, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { reviewVisibleSql } from "./reputation";

const a = schema.agencies, m = schema.agencyMembers;

/** The agency this person is an active member of (with their role), or null. */
export async function myAgency(userId: string) {
  const [r] = await db.select({ agency: a, role: m.role }).from(m).innerJoin(a, eq(a.id, m.agencyId))
    .where(and(eq(m.userId, userId), eq(m.status, "active")));
  return r ?? null;
}
export const canManage = (role: string | undefined | null) => role === "owner" || role === "manager";

/** Pending invitations for this person. */
export async function myInvitations(userId: string) {
  return db.select({ agency: a, role: m.role }).from(m).innerJoin(a, eq(a.id, m.agencyId))
    .where(and(eq(m.userId, userId), eq(m.status, "invited")));
}

/** Team list with each member's profile title and avatar. */
export async function members(agencyId: string, statuses: ("active" | "invited")[] = ["active"]) {
  const u = schema.users, f = schema.freelancerProfiles;
  return db.select({ userId: m.userId, role: m.role, status: m.status, joinedAt: m.joinedAt, name: u.fullName, avatarUrl: u.avatarUrl, title: f.title, headline: f.headline, searchVisible: f.searchVisible })
    .from(m).innerJoin(u, eq(u.id, m.userId)).leftJoin(f, eq(f.userId, m.userId))
    .where(and(eq(m.agencyId, agencyId), inArray(m.status, statuses))).orderBy(sql`case ${m.role} when 'owner' then 0 when 'manager' then 1 else 2 end`, u.fullName);
}

/** Per-member performance on the agency's contracts: assigned, completed, average rating from clients. */
export async function teamPerformance(agencyId: string) {
  const r = await db.execute<{ user_id: string; assigned: number; active: number; completed: number; rating: string | null }>(sql`
    select c.assigned_to as user_id, count(*)::int as assigned,
      count(*) filter (where c.status in ('active','submitted_for_review','revision_requested'))::int as active,
      count(*) filter (where c.status = 'completed')::int as completed,
      round(avg(rv.rating)::numeric, 1)::text as rating
    from contracts c left join reviews rv on rv.contract_id = c.id and rv.reviewee_id = c.freelancer_id and ${reviewVisibleSql("rv")}
    where c.agency_id = ${agencyId} and c.assigned_to is not null group by c.assigned_to`);
  return new Map(r.rows.map((x) => [x.user_id, x]));
}

/** The agency's contracts (newest first) with who is assigned. */
export async function agencyContracts(agencyId: string) {
  const c = schema.contracts, u = schema.users;
  return db.select({ id: c.id, title: c.title, status: c.status, amount: c.amount, currency: c.currency, deadline: c.deadline, assignedTo: c.assignedTo, client: u.fullName, createdAt: c.createdAt })
    .from(c).innerJoin(u, eq(u.id, c.clientId)).where(eq(c.agencyId, agencyId)).orderBy(desc(c.createdAt)).limit(100);
}

/** Confirmed earnings (after the freelancer fee) on agency contracts, per currency. */
export async function agencyEarnings(agencyId: string) {
  const r = await db.execute<{ currency: string; net: string; n: number }>(sql`
    select p.currency, coalesce(sum(coalesce(p.freelancer_net, p.amount)), 0)::text as net, count(*)::int as n
    from payments p join contracts c on c.id = p.contract_id where c.agency_id = ${agencyId} and p.status = 'completed' group by p.currency`);
  return r.rows.map((x) => ({ currency: x.currency, net: Number(x.net), n: x.n }));
}

/** Public figures for an agency page. */
export async function agencyStats(agencyId: string, ownerId: string) {
  const [r] = (await db.execute<{ completed: number; rating: string | null; reviews: number }>(sql`
    select (select count(*)::int from contracts where agency_id = ${agencyId} and status = 'completed') as completed,
      (select round(avg(rv.rating)::numeric, 1)::text from reviews rv join contracts c on c.id = rv.contract_id where c.agency_id = ${agencyId} and rv.reviewee_id = ${ownerId} and ${reviewVisibleSql("rv")}) as rating,
      (select count(*)::int from reviews rv join contracts c on c.id = rv.contract_id where c.agency_id = ${agencyId} and rv.reviewee_id = ${ownerId} and ${reviewVisibleSql("rv")}) as reviews`)).rows;
  return r;
}

/** Up to 12 portfolio items from the agency's visible members. */
export async function agencyPortfolio(agencyId: string) {
  const p = schema.portfolios, f = schema.freelancerProfiles, u = schema.users;
  return db.select({ id: p.id, title: p.title, description: p.description, freelancerId: p.freelancerId, name: u.fullName })
    .from(p).innerJoin(m, and(eq(m.userId, p.freelancerId), eq(m.agencyId, agencyId), eq(m.status, "active")))
    .innerJoin(u, eq(u.id, p.freelancerId)).leftJoin(f, eq(f.userId, p.freelancerId))
    .where(sql`coalesce(${f.searchVisible}, true)`).orderBy(desc(p.createdAt)).limit(12);
}

/** All agencies for the admin list, with team size. */
export async function allAgencies() {
  const u = schema.users;
  return db.select({ agency: a, owner: u.fullName, ownerEmail: u.email, team: sql<number>`(select count(*)::int from agency_members x where x.agency_id = ${a.id} and x.status = 'active')` })
    .from(a).innerJoin(u, eq(u.id, a.ownerId)).orderBy(desc(a.createdAt)).limit(300);
}
export const verifiedOnly = isNotNull(a.verifiedAt);

/** Public list of agencies whose owner is an active member. Verified agencies come first. */
export async function listPublicAgencies() {
  const u = schema.users;
  return db.select({
    id: a.id, name: a.name, tagline: a.tagline, city: a.city, country: a.country, verifiedAt: a.verifiedAt,
    team: sql<number>`(select count(*)::int from agency_members x where x.agency_id = ${a.id} and x.status = 'active')`,
  }).from(a).innerJoin(u, eq(u.id, a.ownerId))
    .where(and(eq(u.status, "active"), isNull(u.deletedAt)))
    .orderBy(sql`${a.verifiedAt} is null`, desc(a.createdAt)).limit(200);
}
