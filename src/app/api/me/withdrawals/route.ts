import { z } from "zod";
import { sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, limit, HttpError } from "@/lib/api";
import { balances, withdrawalsFor, openWithdrawal, MIN_PAYOUT, maskDestination } from "@/lib/payouts";
import { audit, notify } from "@/lib/audit";
import { eq } from "drizzle-orm";
import { formatMoney } from "@/lib/validators";
import { CURRENCIES } from "@/lib/validators";

/** The freelancer's balances and payout history (destinations masked). */
export const GET = handler(async () => {
  const user = await requireUser({ roles: ["freelancer"] });
  const [b, list] = await Promise.all([balances(user.id), withdrawalsFor(user.id)]);
  return ok({ balances: b, withdrawals: list.map((w) => ({ ...w, destination: maskDestination(w.destination) })) });
});

const Req = z.object({
  amount: z.coerce.number().positive().max(10_000_000),
  currency: z.enum(CURRENCIES),
  destination: z.discriminatedUnion("method", [
    z.object({ method: z.literal("bank"), bank: z.string().trim().min(2).max(80), accountName: z.string().trim().min(2).max(120), accountNumber: z.string().trim().regex(/^[0-9 -]{6,30}$/) }),
    z.object({ method: z.literal("telebirr"), accountName: z.string().trim().min(2).max(120), phone: z.string().trim().regex(/^(\+?251|0)?9\d{8}$/) }),
  ]),
});

/** Ask for a payout of available (approved) money. One open request per currency; never more than the balance. */
export const POST = handler(async (req) => {
  const user = await requireUser({ roles: ["freelancer"], verified: true });
  await limit(`withdraw:${user.id}`, 10, 86400);
  const input = await body(req, Req);
  const amount = Math.round(input.amount * 100) / 100;
  if (amount < (MIN_PAYOUT[input.currency] ?? 1)) throw new HttpError(422, `The minimum payout is ${MIN_PAYOUT[input.currency]} ${input.currency}`);
  const w = await db.transaction(async (tx) => {
    // One payout decision at a time per freelancer, so two quick requests can't both spend the same balance.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"withdraw:" + user.id}))`);
    if (await openWithdrawal(user.id, input.currency)) throw new HttpError(409, "You already have a payout request in progress for this currency");
    const available = (await balances(user.id, tx))[input.currency]?.available ?? 0;
    if (amount > available + 1e-9) throw new HttpError(422, `You can withdraw up to ${available.toFixed(2)} ${input.currency}`);
    const [row] = await tx.insert(schema.withdrawals).values({
      freelancerId: user.id, amount: amount.toFixed(2), currency: input.currency, method: input.destination.method, destination: JSON.stringify(input.destination),
    }).returning();
    return row;
  });
  await audit(user.id, "withdrawal.request", "withdrawal", w.id, { amount, currency: input.currency, method: input.destination.method });
  // Tell the admins there is money to send.
  const admins = await db.select({ id: schema.userRoles.userId }).from(schema.userRoles).where(eq(schema.userRoles.role, "admin"));
  await Promise.all(admins.map((a) => notify(a.id, "withdrawal.requested", { title: ["notif.payoutRequestTitle"], body: ["notif.payoutRequestBody", { name: user.fullName, amount: formatMoney(amount, input.currency) }] }, "/admin/payouts")));
  return ok({ id: w.id, status: w.status }, 201);
});
