import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { reviewSchema } from "@/lib/validators";
import { loadContract } from "@/lib/contracts";
import { audit, notify } from "@/lib/audit";
import { and, eq, inArray } from "drizzle-orm";

type Ctx = { params: Promise<{ id: string }> };
/**
 * Each party may review the other once, after completion, and only when money has really changed hands:
 * at least one payment on the contract was verified (by the provider or an administrator).
 * A payment that was later refunded still counts, so a client can review work they were refunded for.
 */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser();
  const { c, role } = await loadContract((await params).id, user);
  if (role === "admin") throw new HttpError(403, "Only contract participants can leave reviews");
  if (c.status !== "completed") throw new HttpError(409, "Reviews open once the contract is completed");
  const input = await body(req, reviewSchema);
  const [paid] = await db.select({ id: schema.payments.id }).from(schema.payments)
    .where(and(eq(schema.payments.contractId, c.id), inArray(schema.payments.status, ["completed", "refunded"]))).limit(1);
  if (!paid) throw new HttpError(409, "Reviews open once a payment for this contract has been verified");
  const revieweeId = role === "client" ? c.freelancerId : c.clientId;
  const [r] = await db.insert(schema.reviews).values({ contractId: c.id, reviewerId: user.id, revieweeId, ...input })
    .onConflictDoNothing().returning();
  if (!r) throw new HttpError(409, "You've already reviewed this contract");
  await audit(user.id, "review.created", "review", r.id, { contractId: c.id });
  await notify(revieweeId, "review.received", { title: ["notif.reviewTitle", { n: input.rating }], body: ["notif.reviewBody", { name: user.fullName, title: c.title }] }, `/dashboard/contracts/${c.id}`);
  return ok({ review: { id: r.id } }, 201);
});
