import "server-only";
import { and, desc, eq, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";

/** Payments on the user's contracts: as the payer (client) or as the freelancer being paid. Admins see all. */
export async function paymentHistory(user: { id: string; roles: string[] }, scope: "client" | "freelancer" | "admin") {
  const p = schema.payments, c = schema.contracts, m = schema.milestones, a = schema.paymentAccounts;
  const fl = alias(schema.users, "fl"), cl = alias(schema.users, "cl");
  const where = scope === "admin" ? undefined : scope === "client" ? eq(c.clientId, user.id) : eq(c.freelancerId, user.id);
  const rows = await db.select({
    id: p.id, createdAt: p.createdAt, verifiedAt: p.verifiedAt, status: p.status, provider: p.provider, account: a.provider,
    amount: p.amount, currency: p.currency, feeAmount: p.feeAmount, freelancerNet: p.freelancerNet, feePercent: p.feePercent,
    reference: p.payerReference, providerReference: p.providerReference, providerRef: p.providerRef,
    refundedAt: p.refundedAt, refundReference: p.refundReference, refundNote: p.refundNote, reviewNote: p.reviewNote,
    contractId: c.id, contractTitle: c.title, milestone: m.title, client: cl.fullName, freelancer: fl.fullName,
  }).from(p).innerJoin(c, eq(c.id, p.contractId)).leftJoin(m, eq(m.id, p.milestoneId)).leftJoin(a, eq(a.id, p.paymentAccountId))
    .innerJoin(cl, eq(cl.id, c.clientId)).innerJoin(fl, eq(fl.id, c.freelancerId))
    // Freelancers only see payments that actually exist for them: confirmed, refunded, or waiting for review.
    .where(scope === "freelancer" ? and(where, or(eq(p.status, "completed"), eq(p.status, "refunded"), and(eq(p.status, "pending"), eq(p.provider, "manual")))) : where)
    .orderBy(desc(p.createdAt)).limit(2000);
  return rows;
}

export type HistoryRow = Awaited<ReturnType<typeof paymentHistory>>[number];

/** Totals per currency: paid (confirmed, not refunded), waiting, refunded, fees, freelancer net. */
export function totals(rows: HistoryRow[]) {
  const out: Record<string, { paid: number; waiting: number; refunded: number; fees: number; net: number; count: number }> = {};
  for (const r of rows) {
    const t = (out[r.currency] ??= { paid: 0, waiting: 0, refunded: 0, fees: 0, net: 0, count: 0 });
    if (r.status === "completed") { t.paid += Number(r.amount); t.fees += Number(r.feeAmount ?? 0); t.net += Number(r.freelancerNet ?? r.amount); t.count++; }
    else if (r.status === "pending" && r.provider === "manual") t.waiting += Number(r.amount);
    else if (r.status === "refunded") t.refunded += Number(r.amount);
  }
  return out;
}

/** Completed amounts per month for the last `months` months (oldest first), in the main currency. Freelancers see what they received. */
export function monthly(rows: HistoryRow[], scope: "client" | "freelancer", months = 6) {
  const cur = Object.entries(totals(rows)).sort((a, b) => b[1].count - a[1].count)[0]?.[0] ?? "ETB";
  const now = new Date();
  const keys = Array.from({ length: months }, (_, i) => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1 - i), 1)); return d.toISOString().slice(0, 7); });
  const sums = new Map(keys.map((k) => [k, 0]));
  for (const r of rows) {
    if (r.status !== "completed" || r.currency !== cur) continue;
    const k = new Date(r.verifiedAt ?? r.createdAt).toISOString().slice(0, 7);
    if (sums.has(k)) sums.set(k, sums.get(k)! + Number(scope === "freelancer" ? (r.freelancerNet ?? r.amount) : r.amount));
  }
  return { currency: cur, months: keys.map((k) => ({ month: k, amount: Math.round(sums.get(k)! * 100) / 100 })) };
}
