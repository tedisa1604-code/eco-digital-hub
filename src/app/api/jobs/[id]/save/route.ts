import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser, HttpError } from "@/lib/api";
import { getJob } from "@/lib/jobs";

type Ctx = { params: Promise<{ id: string }> };
export const POST = handler<Ctx>(async (_req, { params }) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const data = await getJob((await params).id, user);
  if (!data || data.job.status !== "open") throw new HttpError(404, "Job not found");
  await db.insert(schema.savedJobs).values({ userId: user.id, jobId: data.job.id }).onConflictDoNothing();
  return ok({ saved: true });
});
export const DELETE = handler<Ctx>(async (_req, { params }) => {
  const user = await requireUser({ roles: ["freelancer"] });
  await db.delete(schema.savedJobs).where(and(eq(schema.savedJobs.userId, user.id), eq(schema.savedJobs.jobId, (await params).id)));
  return ok({ saved: false });
});
