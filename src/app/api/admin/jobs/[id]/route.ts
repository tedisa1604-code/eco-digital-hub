import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { audit, notify } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
/** Remove (hide) or restore a job, e.g. for fraud. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin", "moderator"] });
  const { removed, reason } = await body(req, z.object({ removed: z.boolean(), reason: z.string().trim().min(3).max(1000) }));
  const [j] = await db.update(schema.jobs).set({ removedByAdmin: removed }).where(eq(schema.jobs.id, (await params).id)).returning();
  if (!j) throw new HttpError(404, "Job not found");
  await audit(admin.id, removed ? "admin.job_removed" : "admin.job_restored", "job", j.id, { reason });
  await notify(j.clientId, "job.moderation", { title: [removed ? "notif.jobRemovedTitle" : "notif.jobRestoredTitle", { title: j.title }], raw: reason }, `/dashboard/client/jobs/${j.id}`);
  return ok({ removed });
});
