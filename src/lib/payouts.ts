import "server-only";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";

/** Smallest payout we process, per currency (bank and Telebirr transfers cost money to send). */
export const MIN_PAYOUT: Record<string, number> = { ETB: 100, USD: 5 };
export const PAYOUT_METHODS = ["bank", "telebirr"] as const;

/**
 * A freelancer's money per currency.
 * - pending: paid by the client and confirmed, but the work isn't approved yet (milestone not approved / contract not completed).
 * - available: approved work, minus payouts already requested or sent. Refunded payments never count.
 * - inPayout: requested or approved payouts not yet sent.  - paidOut: payouts sent.
 */
type Exec = Pick<typeof db, "execute" | "select">;
export async function balances(freelancerId: string, exec: Exec = db) {
  const rows = await exec.execute<{ currency: string; released: string; held: string }>(sql`
    select p.currency,
      coalesce(sum(coalesce(p.freelancer_net, p.amount)) filter (where
        (p.milestone_id is not null and m.status in ('approved','paid')) or (p.milestone_id is null and c.status = 'completed')), 0)::text as released,
      coalesce(sum(coalesce(p.freelancer_net, p.amount)) filter (where not (
        (p.milestone_id is not null and m.status in ('approved','paid')) or (p.milestone_id is null and c.status = 'completed'))), 0)::text as held
    from payments p join contracts c on c.id = p.contract_id left join milestones m on m.id = p.milestone_id
    where c.freelancer_id = ${freelancerId} and p.status = 'completed'
    group by p.currency`);
  const w = await exec.select({ currency: schema.withdrawals.currency, status: schema.withdrawals.status, total: sql<string>`sum(${schema.withdrawals.amount})::text` })
    .from(schema.withdrawals).where(eq(schema.withdrawals.freelancerId, freelancerId)).groupBy(schema.withdrawals.currency, schema.withdrawals.status);
  const out: Record<string, { available: number; pending: number; inPayout: number; paidOut: number }> = {};
  const get = (c: string) => (out[c] ??= { available: 0, pending: 0, inPayout: 0, paidOut: 0 });
  for (const r of rows.rows) { const b = get(r.currency); b.available += Number(r.released); b.pending += Number(r.held); }
  for (const r of w) {
    const b = get(r.currency); const n = Number(r.total);
    if (r.status === "requested" || r.status === "approved") { b.inPayout += n; b.available -= n; }
    else if (r.status === "paid") { b.paidOut += n; b.available -= n; }
  }
  for (const b of Object.values(out)) for (const k of Object.keys(b) as (keyof typeof b)[]) b[k] = Math.round(b[k] * 100) / 100;
  return out;
}

export async function withdrawalsFor(freelancerId: string) {
  return db.select().from(schema.withdrawals).where(eq(schema.withdrawals.freelancerId, freelancerId)).orderBy(desc(schema.withdrawals.createdAt)).limit(100);
}

export async function openWithdrawal(freelancerId: string, currency: string) {
  const [w] = await db.select({ id: schema.withdrawals.id }).from(schema.withdrawals)
    .where(and(eq(schema.withdrawals.freelancerId, freelancerId), eq(schema.withdrawals.currency, currency as "ETB"), inArray(schema.withdrawals.status, ["requested", "approved"])));
  return w ?? null;
}

/** Where to send the money, stored as JSON text. Shown masked everywhere except to admins processing it. */
export type Destination = { method: "bank"; bank: string; accountName: string; accountNumber: string } | { method: "telebirr"; phone: string; accountName: string };
export const maskDestination = (raw: string) => {
  try {
    const d = JSON.parse(raw) as Destination;
    const tail = (s: string) => `•••• ${s.slice(-4)}`;
    return d.method === "bank" ? `${d.bank} ${tail(d.accountNumber)}` : `Telebirr ${tail(d.phone)}`;
  } catch { return "—"; }
};
