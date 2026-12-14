import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { HttpError } from "@/lib/api";
import { saveUpload, deleteStored } from "@/lib/storage";
import { audit, notify } from "@/lib/audit";
import { markCompleted, payableItems } from "./service";

/**
 * Manual payments: the client transfers money to one of the platform's listed accounts (bank or mobile money),
 * then uploads the receipt and the transaction number. Nothing counts as paid until an admin has checked
 * that the money arrived in the account and approves it.
 */
export const activeAccounts = (currency?: "ETB" | "USD") => db.select().from(schema.paymentAccounts)
  .where(currency ? and(eq(schema.paymentAccounts.isActive, true), eq(schema.paymentAccounts.currency, currency)) : eq(schema.paymentAccounts.isActive, true))
  .orderBy(asc(schema.paymentAccounts.sortOrder), asc(schema.paymentAccounts.id));

export async function submitManualPayment(contractId: string, user: { id: string }, input: { milestoneId: string | null; accountId: number; reference: string; file: File }) {
  const [c] = await db.select().from(schema.contracts).where(eq(schema.contracts.id, contractId));
  if (!c || c.clientId !== user.id) throw new HttpError(404, "Contract not found");
  const item = (await payableItems(c.id)).find((i) => i.milestoneId === input.milestoneId);
  if (!item) throw new HttpError(409, "There is nothing to pay for this item");
  const [acc] = await db.select().from(schema.paymentAccounts).where(and(eq(schema.paymentAccounts.id, input.accountId), eq(schema.paymentAccounts.isActive, true)));
  if (!acc || acc.currency !== c.currency) throw new HttpError(422, "Choose one of the listed accounts");
  const reference = input.reference.trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9\-/ ]{3,59}$/.test(reference)) throw new HttpError(422, "Enter the transaction number from your receipt");
  const dup = await db.select({ id: schema.payments.id }).from(schema.payments)
    .where(and(eq(schema.payments.paymentAccountId, acc.id), eq(schema.payments.payerReference, reference))).limit(1);
  if (dup.length) throw new HttpError(409, "This transaction number was already submitted");

  const f = await saveUpload(input.file, "payment-proofs");
  if (!f.mimeType.startsWith("image/") && f.mimeType !== "application/pdf") { await deleteStored(f.storageKey); throw new HttpError(415, "Upload a screenshot or PDF of your receipt"); }
  try {
    const [p] = await db.insert(schema.payments).values({
      contractId: c.id, milestoneId: input.milestoneId, payerId: user.id, amount: item.quote.total, currency: c.currency, feePercent: item.quote.freelancerPct.toFixed(2), feeAmount: item.quote.platformFee, freelancerNet: item.quote.freelancerNet, provider: "manual",
      providerRef: `man-${crypto.randomUUID()}`, status: "pending", paymentAccountId: acc.id, payerReference: reference,
      proofKey: f.storageKey, proofName: f.fileName, proofMime: f.mimeType,
    }).returning();
    await audit(user.id, "payment.manual_submitted", "payment", p.id, { account: acc.provider, reference, amount: item.quote.total });
    const admins = await db.select({ id: schema.userRoles.userId }).from(schema.userRoles).where(eq(schema.userRoles.role, "admin"));
    for (const a of admins) await notify(a.id, "payment.review", { title: ["notif.paymentReviewTitle", { title: c.title }],
      body: ["notif.paymentReviewBody", { amount: `${c.currency} ${Number(item.quote.total).toLocaleString("en-US")}`, account: acc.provider, reference }] }, "/admin/payments");
    return { id: p.id };
  } catch (e) {
    await deleteStored(f.storageKey);
    if ((e as { code?: string })?.code === "23505" || (e as { cause?: { code?: string } })?.cause?.code === "23505") throw new HttpError(409, "This transaction number was already submitted");
    throw e;
  }
}

export async function reviewManualPayment(paymentId: string, admin: { id: string }, approve: boolean, note: string | null) {
  const [p] = await db.select().from(schema.payments).where(eq(schema.payments.id, paymentId));
  if (!p || p.provider !== "manual") throw new HttpError(404, "Not found");
  if (p.status !== "pending") throw new HttpError(409, "This payment was already reviewed");
  if (approve) {
    await markCompleted(p, { eventId: `manual:${p.id}`, reference: p.payerReference, actorId: admin.id, reviewedBy: admin.id, note });
    return "completed";
  }
  if (!note || note.trim().length < 5) throw new HttpError(422, "Explain why the payment was not accepted");
  const upd = await db.update(schema.payments).set({ status: "failed", reviewedBy: admin.id, reviewedAt: new Date(), reviewNote: note.trim() })
    .where(and(eq(schema.payments.id, p.id), eq(schema.payments.status, "pending"))).returning({ id: schema.payments.id });
  if (!upd.length) throw new HttpError(409, "This payment was already reviewed");
  await audit(admin.id, "payment.manual_rejected", "payment", p.id, { note });
  if (p.contractId) {
    const [c] = await db.select({ title: schema.contracts.title }).from(schema.contracts).where(eq(schema.contracts.id, p.contractId));
    await notify(p.payerId, "payment.rejected", { title: ["notif.paymentRejectedTitle", { title: c?.title ?? "" }], raw: note.trim() }, `/dashboard/contracts/${p.contractId}`);
  }
  return "failed";
}
