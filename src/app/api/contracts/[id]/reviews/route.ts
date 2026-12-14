import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { reviewSchema } from "@/lib/validators";
import { loadContract } from "@/lib/contracts";
import { audit, notify } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
/** Each party may review the other once, after completion. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser();
  const { c, role } = await loadContract((await params).id, user);
  if (role === "admin") throw new HttpError(403, "Only contract participants can leave reviews");
  if (c.status !== "completed") throw new HttpError(409, "Reviews open once the contract is completed");
  const input = await body(req, reviewSchema);
  const revieweeId = role === "client" ? c.freelancerId : c.clientId;
  const [r] = await db.insert(schema.reviews).values({ contractId: c.id, reviewerId: user.id, revieweeId, ...input })
    .onConflictDoNothing().returning();
  if (!r) throw new HttpError(409, "You've already reviewed this contract");
  await audit(user.id, "review.created", "review", r.id, { contractId: c.id });
  await notify(revieweeId, "review.received", { title: ["notif.reviewTitle", { n: input.rating }], body: ["notif.reviewBody", { name: user.fullName, title: c.title }] }, `/dashboard/contracts/${c.id}`);
  return ok({ review: { id: r.id } }, 201);
});
