import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError, limit } from "@/lib/api";
import { reviewReplySchema } from "@/lib/validators";
import { reviewIsVisible } from "@/lib/reputation";
import { audit, notify } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
/** The person who was reviewed may answer once, publicly, after the review is revealed. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser();
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "Review not found");
  await limit(`reply:${user.id}`, 20, 3600);
  const { reply } = await body(req, reviewReplySchema);
  const [r] = await db.select().from(schema.reviews).where(and(eq(schema.reviews.id, id), eq(schema.reviews.revieweeId, user.id)));
  if (!r) throw new HttpError(404, "Review not found");
  const [c] = await db.select({ completedAt: schema.contracts.completedAt, title: schema.contracts.title }).from(schema.contracts).where(eq(schema.contracts.id, r.contractId));
  const all = await db.select({ reviewerId: schema.reviews.reviewerId }).from(schema.reviews).where(eq(schema.reviews.contractId, r.contractId));
  if (!reviewIsVisible(r, all, c?.completedAt ?? null)) throw new HttpError(409, "You can reply once the review is visible");
  const [u] = await db.update(schema.reviews).set({ reply, repliedAt: new Date() })
    .where(and(eq(schema.reviews.id, id), isNull(schema.reviews.reply))).returning({ id: schema.reviews.id });
  if (!u) throw new HttpError(409, "You've already replied to this review");
  await audit(user.id, "review.replied", "review", id, {});
  await notify(r.reviewerId, "review.replied", { title: ["notif.reviewReplyTitle", { name: user.fullName }], body: ["notif.reviewReplyBody", { title: c?.title ?? "" }] }, `/dashboard/contracts/${r.contractId}`);
  return ok({ ok: true });
});
