import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

/** Days after a contract ends before a one-sided review is shown anyway (as on Upwork). */
export const REVIEW_BLIND_DAYS = 14;

/**
 * Blind reviews: a review becomes visible to the other side and the public only once both sides have reviewed,
 * or REVIEW_BLIND_DAYS after the contract ended. So nobody can wait to see the other review before writing theirs.
 * `r` is the SQL alias of the reviews table in the surrounding query.
 */
export const reviewVisibleSql = (r = "r") => sql.raw(`(not ${r}.hidden and (
  exists (select 1 from reviews r2 where r2.contract_id = ${r}.contract_id and r2.reviewer_id <> ${r}.reviewer_id)
  or coalesce((select c.completed_at from contracts c where c.id = ${r}.contract_id), ${r}.created_at) < now() - interval '${REVIEW_BLIND_DAYS} days'))`);

export function reviewIsVisible(review: { hidden: boolean; reviewerId: string; createdAt: Date }, all: { reviewerId: string }[], completedAt: Date | null) {
  if (review.hidden) return false;
  if (all.some((x) => x.reviewerId !== review.reviewerId)) return true;
  return (completedAt ?? review.createdAt).getTime() < Date.now() - REVIEW_BLIND_DAYS * 86_400_000;
}

/** Thresholds, shown to members on the Trust page. */
export const JSS_MIN_CONTRACTS = 3;
export const TOP_RATED = { jss: 90, completed: 5, rating: 4.5 };

export type Reputation = { jss: number | null; ended: number; completed: number; rating: number | null; reviews: number; topRated: boolean; idVerified: boolean; phoneVerified: boolean };

/**
 * Job Success Score: of the freelancer's contracts that ended in the last 24 months (completed, or cancelled after
 * the freelancer accepted), the share that went well. A contract went well when it was completed and the client did
 * not rate it 3 stars or lower publicly or 6 or lower privately. Needs JSS_MIN_CONTRACTS ended contracts, else null.
 * Top Rated: JSS ≥ 90, ≥ 5 completed contracts, average public rating ≥ 4.5, ID verified and no open dispute.
 */
export async function reputationFor(ids: string[]): Promise<Record<string, Reputation>> {
  if (!ids.length) return {};
  const rows = await db.execute<{ id: string; ended: number; good: number; completed: number; rating: string | null; reviews: number;
    disputes: number; id_verified: boolean; phone_verified: boolean }>(sql`
    select u.id,
      (select count(*)::int from contracts c where c.freelancer_id = u.id and coalesce(c.completed_at, c.updated_at) > now() - interval '24 months'
        and (c.status = 'completed' or (c.status = 'cancelled' and c.accepted_at is not null))) as ended,
      (select count(*)::int from contracts c where c.freelancer_id = u.id and c.status = 'completed' and c.completed_at > now() - interval '24 months'
        and not exists (select 1 from reviews r where r.contract_id = c.id and r.reviewer_id = c.client_id and (r.rating <= 3 or r.private_score <= 6))) as good,
      (select count(*)::int from contracts c where c.freelancer_id = u.id and c.status = 'completed') as completed,
      (select round(avg(r.rating)::numeric, 2) from reviews r where r.reviewee_id = u.id and ${reviewVisibleSql("r")}) as rating,
      (select count(*)::int from reviews r where r.reviewee_id = u.id and ${reviewVisibleSql("r")}) as reviews,
      (select count(*)::int from disputes d join contracts c on c.id = d.contract_id where c.freelancer_id = u.id and d.status in ('open','under_review')) as disputes,
      u.id_verified_at is not null as id_verified, u.phone_verified_at is not null as phone_verified
    from users u where u.id in (${sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `)})`);
  const out: Record<string, Reputation> = {};
  for (const r of rows.rows) {
    const jss = r.ended >= JSS_MIN_CONTRACTS ? Math.round((100 * r.good) / r.ended) : null;
    const rating = r.rating == null ? null : Number(r.rating);
    out[r.id] = { jss, ended: r.ended, completed: r.completed, rating, reviews: r.reviews, idVerified: r.id_verified, phoneVerified: r.phone_verified,
      topRated: jss != null && jss >= TOP_RATED.jss && r.completed >= TOP_RATED.completed && rating != null && rating >= TOP_RATED.rating && r.id_verified && r.disputes === 0 };
  }
  return out;
}

export async function reputationOne(id: string) {
  return (await reputationFor([id]))[id] ?? null;
}

/** Average of each rating category over the visible reviews someone received. */
export async function categoryAverages(revieweeId: string) {
  const [row] = (await db.execute<{ professionalism: string | null; communication: string | null; quality: string | null; on_time: string | null }>(sql`
    select round(avg(r.professionalism)::numeric,1) as professionalism, round(avg(r.communication)::numeric,1) as communication,
      round(avg(r.quality)::numeric,1) as quality, round(avg(r.on_time)::numeric,1) as on_time
    from reviews r where r.reviewee_id = ${revieweeId} and ${reviewVisibleSql("r")}`)).rows;
  if (!row || row.quality == null) return null;
  return { professionalism: Number(row.professionalism), communication: Number(row.communication), quality: Number(row.quality), onTime: Number(row.on_time) };
}

