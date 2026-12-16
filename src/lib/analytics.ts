import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

/** Last 12 months (Ethiopia time), oldest first: sign-ups, jobs posted, contracts started, confirmed payment volume (ETB). */
export async function monthlyActivity() {
  const r = await db.execute<{ month: string; users: number; jobs: number; contracts: number; volume: string; fees: string }>(sql`
    with m as (select generate_series(date_trunc('month', (now() at time zone 'Africa/Addis_Ababa')) - interval '11 months',
                                      date_trunc('month', (now() at time zone 'Africa/Addis_Ababa')), interval '1 month') as m)
    select to_char(m.m, 'YYYY-MM') as month,
      (select count(*)::int from users u where date_trunc('month', u.created_at at time zone 'Africa/Addis_Ababa') = m.m and u.deleted_at is null) as users,
      (select count(*)::int from jobs j where j.published_at is not null and date_trunc('month', j.published_at at time zone 'Africa/Addis_Ababa') = m.m) as jobs,
      (select count(*)::int from contracts c where date_trunc('month', c.created_at at time zone 'Africa/Addis_Ababa') = m.m) as contracts,
      (select coalesce(sum(p.amount), 0)::text from payments p where p.status in ('completed','refunded') and p.currency = 'ETB'
         and date_trunc('month', coalesce(p.verified_at, p.created_at) at time zone 'Africa/Addis_Ababa') = m.m) as volume,
      (select coalesce(sum(p.fee_amount), 0)::text from payments p where p.status = 'completed' and p.currency = 'ETB'
         and date_trunc('month', coalesce(p.verified_at, p.created_at) at time zone 'Africa/Addis_Ababa') = m.m) as fees
    from m order by m.m`);
  return r.rows.map((x) => ({ month: x.month, users: x.users, jobs: x.jobs, contracts: x.contracts, volume: Number(x.volume), fees: Number(x.fees) }));
}

/** Money and moderation figures the admin acts on. */
export async function operationsFigures() {
  const r = await db.execute<{ payouts_n: number; payouts_amt: string; paid_out: string; active_contracts: number; open_disputes: number; open_reports: number; moderators: number }>(sql`
    select
      (select count(*)::int from withdrawals where status in ('requested','approved')) as payouts_n,
      (select coalesce(sum(amount),0)::text from withdrawals where status in ('requested','approved') and currency = 'ETB') as payouts_amt,
      (select coalesce(sum(amount),0)::text from withdrawals where status = 'paid' and currency = 'ETB') as paid_out,
      (select count(*)::int from contracts where status in ('active','revision_requested','submitted_for_review','disputed')) as active_contracts,
      (select count(*)::int from disputes where status in ('open','under_review')) as open_disputes,
      (select count(*)::int from reports where status = 'open') as open_reports,
      (select count(distinct user_id)::int from user_roles where role = 'moderator') as moderators`);
  const x = r.rows[0];
  return { payoutsOpen: x.payouts_n, payoutsAmount: Number(x.payouts_amt), paidOut: Number(x.paid_out), activeContracts: x.active_contracts, openDisputes: x.open_disputes, openReports: x.open_reports, moderators: x.moderators };
}
