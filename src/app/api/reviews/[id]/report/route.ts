import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { reportSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
/** The person reviewed can report a review for admin investigation. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser();
  const id = (await params).id;
  const { reason } = await body(req, reportSchema);
  const [r] = await db.update(schema.reviews).set({ reportedAt: new Date(), reportReason: reason })
    .where(and(eq(schema.reviews.id, id), eq(schema.reviews.revieweeId, user.id), isNull(schema.reviews.reportedAt))).returning();
  if (!r) throw new HttpError(404, "Review not found or already reported");
  await audit(user.id, "review.reported", "review", id, { reason });
  return ok({ reported: true });
});
