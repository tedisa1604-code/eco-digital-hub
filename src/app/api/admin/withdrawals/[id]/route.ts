import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { audit, notify } from "@/lib/audit";
import { formatMoney } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };
const Act = z.discriminatedUnion("action", [
  z.object({ action: z.literal("paid"), reference: z.string().trim().min(3).max(100) }),
  z.object({ action: z.literal("rejected"), note: z.string().trim().min(5).max(1000) }),
]);

/** Admin records a payout as sent (with the bank/Telebirr reference) or rejects it (money returns to the balance). */
export const POST = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const id = (await params).id;
  const input = await body(req, Act);
  const now = new Date();
  const [w] = await db.update(schema.withdrawals).set(input.action === "paid"
    ? { status: "paid", payoutReference: input.reference, paidAt: now, reviewedBy: admin.id, reviewedAt: now }
    : { status: "rejected", adminNote: input.note, reviewedBy: admin.id, reviewedAt: now })
    .where(and(eq(schema.withdrawals.id, id), inArray(schema.withdrawals.status, ["requested", "approved"]))).returning();
  if (!w) throw new HttpError(409, "This payout was already processed");
  await audit(admin.id, `withdrawal.${input.action}`, "withdrawal", id, input.action === "paid" ? { reference: input.reference } : { note: input.note });
  const amount = formatMoney(w.amount, w.currency);
  await notify(w.freelancerId, `withdrawal.${input.action}`, input.action === "paid"
    ? { title: ["notif.payoutPaidTitle"], body: ["notif.payoutPaidBody", { amount, reference: input.reference }] }
    : { title: ["notif.payoutRejectedTitle"], body: ["notif.payoutRejectedBody", { amount, note: input.note }] }, "/dashboard/payouts");
  return ok({ status: w.status });
});
