import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser, HttpError } from "@/lib/api";
import { getFreelancer } from "@/lib/freelancers";
type Ctx = { params: Promise<{ id: string }> };
export const POST = handler<Ctx>(async (_r, { params }) => {
  const user = await requireUser({ roles: ["client"] });
  const f = await getFreelancer((await params).id);
  if (!f) throw new HttpError(404, "Freelancer not found");
  await db.insert(schema.shortlists).values({ clientId: user.id, freelancerId: f.user.id }).onConflictDoNothing();
  return ok({ shortlisted: true });
});
export const DELETE = handler<Ctx>(async (_r, { params }) => {
  const user = await requireUser({ roles: ["client"] });
  await db.delete(schema.shortlists).where(and(eq(schema.shortlists.clientId, user.id), eq(schema.shortlists.freelancerId, (await params).id)));
  return ok({ shortlisted: false });
});
