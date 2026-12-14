import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, inArray, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { HttpError } from "@/lib/api";
import { appUrl } from "@/lib/email";
import { audit, notify } from "@/lib/audit";
import * as chapa from "./chapa";
import { feeQuote } from "./fees";

const FUNDABLE = ["active", "submitted_for_review", "revision_requested"] as const;

/** What the client can pay for right now: each unpaid milestone, or the whole amount of a fixed-price contract. */
export async function payableItems(contractId: string) {
  const [c] = await db.select().from(schema.contracts).where(eq(schema.contracts.id, contractId));
  if (!c || !FUNDABLE.includes(c.status as (typeof FUNDABLE)[number]) || c.paymentType === "hourly") return [];
  // Paid items, and items with a receipt waiting for an admin, can't be paid again.
  const done = await db.select({ milestoneId: schema.payments.milestoneId }).from(schema.payments)
    .where(and(eq(schema.payments.contractId, c.id), or(eq(schema.payments.status, "completed"),
      and(eq(schema.payments.status, "pending"), eq(schema.payments.provider, "manual")))));
  if (c.paymentType === "milestone") {
    const paid = new Set(done.map((d) => d.milestoneId));
    const ms = await db.select().from(schema.milestones).where(and(eq(schema.milestones.contractId, c.id), inArray(schema.milestones.status, ["pending", "submitted"])));
    return Promise.all(ms.filter((m) => !paid.has(m.id)).map(async (m) => ({ milestoneId: m.id as string | null, amount: m.amount, title: m.title, quote: await feeQuote(m.amount) })));
  }
  return done.length ? [] : [{ milestoneId: null as string | null, amount: c.amount, title: c.title, quote: await feeQuote(c.amount) }];
}

export async function startCheckout(contractId: string, milestoneId: string | null, user: { id: string; email: string; fullName: string }) {
  if (!chapa.chapaEnabled()) throw new HttpError(503, "Online payments aren't switched on yet");
  const [c] = await db.select().from(schema.contracts).where(eq(schema.contracts.id, contractId));
  if (!c || c.clientId !== user.id) throw new HttpError(404, "Contract not found");
  const item = (await payableItems(c.id)).find((i) => i.milestoneId === milestoneId);
  if (!item) throw new HttpError(409, "There is nothing to pay for this item");

  const txRef = `edh-${randomBytes(9).toString("base64url")}`;
  const [p] = await db.insert(schema.payments).values({
    contractId: c.id, milestoneId, payerId: user.id, amount: item.quote.total, currency: c.currency, provider: "chapa", providerRef: txRef, status: "pending",
    feePercent: item.quote.freelancerPct.toFixed(2), feeAmount: item.quote.platformFee, freelancerNet: item.quote.freelancerNet,
  }).returning();
  const [first, ...rest] = user.fullName.trim().split(/\s+/);
  try {
    const { checkoutUrl } = await chapa.initialize({
      txRef, amount: item.quote.total, currency: c.currency, email: user.email, firstName: first || "Client", lastName: rest.join(" ") || "-",
      title: "Eco Digital Hub", description: `Contract payment ${txRef}`,
      callbackUrl: appUrl("/api/webhooks/chapa/callback"), returnUrl: appUrl(`/dashboard/contracts/${c.id}?payment=${txRef}`),
    });
    await db.update(schema.payments).set({ checkoutUrl }).where(eq(schema.payments.id, p.id));
    await audit(user.id, "payment.checkout_started", "payment", p.id, { contractId: c.id, milestoneId, amount: item.quote.total, currency: c.currency });
    return { checkoutUrl, txRef };
  } catch {
    await db.update(schema.payments).set({ status: "failed" }).where(eq(schema.payments.id, p.id));
    throw new HttpError(502, "The payment provider didn't respond. Please try again.");
  }
}

/**
 * Asks Chapa whether a payment went through. Only a "success" with the exact amount and currency
 * marks it completed. Safe to call many times (return page, callback, webhook retries).
 */
export async function confirmPayment(txRef: string): Promise<"completed" | "failed" | "pending" | "unknown"> {
  const [p] = await db.select().from(schema.payments).where(eq(schema.payments.providerRef, txRef));
  if (!p) return "unknown";
  if (p.status === "completed" || p.status === "refunded") return "completed";
  if (!chapa.chapaEnabled()) return "pending";
  const v = await chapa.verify(txRef);
  if (v.status === "failed") { await db.update(schema.payments).set({ status: "failed" }).where(and(eq(schema.payments.id, p.id), eq(schema.payments.status, "pending"))); return "failed"; }
  if (v.status !== "success") return "pending";
  if (!chapa.sameAmount(v.amount, p.amount) || v.currency !== p.currency) {
    console.error("[payments] amount/currency mismatch", txRef, v.amount, v.currency);
    await audit(null, "payment.mismatch", "payment", p.id, { expected: [p.amount, p.currency], got: [v.amount, v.currency] });
    return "pending";
  }
  await markCompleted(p, { eventId: `chapa:${v.reference ?? txRef}`, reference: v.reference, raw: v.raw, actorId: p.payerId });
  return "completed";
}

type PaymentRow = typeof schema.payments.$inferSelect;

/** Marks a payment completed exactly once (safe against repeats), funds its milestone, records the transaction and tells both sides. */
export async function markCompleted(p: PaymentRow, o: { eventId: string; reference?: string | null; raw?: unknown; actorId: string | null; reviewedBy?: string; note?: string | null }) {
  const changed = await db.transaction(async (tx) => {
    const upd = await tx.update(schema.payments).set({ status: "completed", verifiedAt: new Date(), providerReference: o.reference ?? null,
      ...(o.reviewedBy ? { reviewedBy: o.reviewedBy, reviewedAt: new Date(), reviewNote: o.note ?? null } : {}) })
      .where(and(eq(schema.payments.id, p.id), eq(schema.payments.status, "pending"))).returning({ id: schema.payments.id });
    if (!upd.length) return false; // already handled by another request
    await tx.insert(schema.paymentTransactions).values({ paymentId: p.id, type: "charge", amount: p.amount, currency: p.currency, provider: p.provider,
      providerEventId: o.eventId, rawPayload: (o.raw ?? null) as object, verifiedAt: new Date() }).onConflictDoNothing();
    if (p.milestoneId) await tx.update(schema.milestones).set({ status: "funded" }).where(and(eq(schema.milestones.id, p.milestoneId), eq(schema.milestones.status, "pending")));
    return true;
  });
  if (!changed || !p.contractId) return changed;
  const [c] = await db.select().from(schema.contracts).where(eq(schema.contracts.id, p.contractId));
  const amount = `${p.currency} ${Number(p.amount).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  await audit(o.actorId, "payment.completed", "payment", p.id, { reference: o.reference, provider: p.provider });
  if (c) {
    await notify(c.freelancerId, "payment.received", { title: ["notif.paymentFundedTitle", { title: c.title }], body: [p.provider === "manual" ? "notif.paymentFundedManualBody" : "notif.paymentFundedBody", { amount }] }, `/dashboard/contracts/${c.id}`);
    await notify(c.clientId, "payment.confirmed", { title: ["notif.paymentConfirmedTitle", { title: c.title }], body: [p.provider === "manual" ? "notif.paymentApprovedBody" : "notif.paymentConfirmedBody", { amount }] }, `/dashboard/contracts/${c.id}`, p.provider === "manual");
  }
  return changed;
}

/** A milestone that was paid for stays "funded" when the client asks for changes. */
export async function milestoneIsFunded(milestoneId: string) {
  const r = await db.select({ id: schema.payments.id }).from(schema.payments)
    .where(and(eq(schema.payments.milestoneId, milestoneId), eq(schema.payments.status, "completed"))).limit(1);
  return r.length > 0;
}
