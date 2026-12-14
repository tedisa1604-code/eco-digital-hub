import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { audit, notify } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
/**
 * Records a refund that the team has already sent back to the client (outside the site), with its bank/telebirr reference.
 * The site never moves money itself; this keeps the records and statements correct.
 */
export const POST = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const { reference, note } = await body(req, z.object({ reference: z.string().trim().min(3).max(100), note: z.string().trim().min(5).max(1000) }));
  const id = (await params).id;
  const [p] = await db.select().from(schema.payments).where(eq(schema.payments.id, id));
  if (!p) throw new HttpError(404, "Not found");
  if (p.status !== "completed") throw new HttpError(409, "Only confirmed payments can be refunded");
  await db.transaction(async (tx) => {
    const u = await tx.update(schema.payments).set({ status: "refunded", refundedAt: new Date(), refundReference: reference, refundNote: note })
      .where(and(eq(schema.payments.id, id), eq(schema.payments.status, "completed"))).returning({ id: schema.payments.id });
    if (!u.length) throw new HttpError(409, "Only confirmed payments can be refunded");
    await tx.insert(schema.paymentTransactions).values({ paymentId: id, type: "refund", amount: p.amount, currency: p.currency, provider: p.provider,
      providerEventId: `refund:${id}`, rawPayload: { reference, note, by: admin.id }, verifiedAt: new Date() }).onConflictDoNothing();
    if (p.milestoneId) await tx.update(schema.milestones).set({ status: "pending" }).where(and(eq(schema.milestones.id, p.milestoneId), eq(schema.milestones.status, "funded")));
  });
  await audit(admin.id, "payment.refunded", "payment", id, { reference });
  if (p.contractId) {
    const [c] = await db.select().from(schema.contracts).where(eq(schema.contracts.id, p.contractId));
    const amount = `${p.currency} ${Number(p.amount).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
    if (c) for (const uid of [c.clientId, c.freelancerId])
      await notify(uid, "payment.refunded", { title: ["notif.refundTitle", { title: c.title }], body: ["notif.refundBody", { amount, reference }] }, `/dashboard/contracts/${c.id}`);
  }
  return ok({ status: "refunded" });
});
