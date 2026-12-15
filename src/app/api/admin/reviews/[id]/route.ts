import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
/** Hide a review after investigation, or keep it (clearing the report). */
export const POST = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin", "moderator"] });
  const { hidden } = await body(req, z.object({ hidden: z.boolean() }));
  const [r] = await db.update(schema.reviews).set({ hidden, ...(hidden ? {} : { reportedAt: null, reportReason: null }) })
    .where(eq(schema.reviews.id, (await params).id)).returning();
  if (!r) throw new HttpError(404, "Review not found");
  await audit(admin.id, hidden ? "admin.review_hidden" : "admin.review_kept", "review", r.id);
  return ok({ hidden });
});
