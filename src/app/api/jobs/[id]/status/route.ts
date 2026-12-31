import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { jobStatusSchema } from "@/lib/validators";
import { getJob } from "@/lib/jobs";
import { audit } from "@/lib/audit";
import { assertNoPhone } from "@/lib/no-phone";
import { queueJobAlerts } from "@/lib/job-alerts";

type Ctx = { params: Promise<{ id: string }> };
// in_progress / completed are set by the system from contracts; clients can still close or cancel.
const ALLOWED: Record<string, string[]> = { draft: ["open", "cancelled"], open: ["paused", "closed", "cancelled"], paused: ["open", "closed", "cancelled"],
  in_progress: ["closed"], closed: [], completed: [], cancelled: [] };

export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["client"], verified: true });
  const data = await getJob((await params).id, { id: user.id, roles: [] });
  if (!data?.isOwner) throw new HttpError(404, "Job not found");
  const { status } = await body(req, jobStatusSchema);
  if (!ALLOWED[data.job.status].includes(status)) throw new HttpError(409, `Can't change a ${data.job.status} job to ${status}`, undefined, ["errorsDyn.jobStatus", { from: `$t:labels.jobStatus.${data.job.status}`, to: `$t:labels.jobStatus.${status}` }]);
  // Drafts saved before phone numbers were refused.
  if (status === "open" && data.job.status === "draft") await assertNoPhone({ title: data.job.title, description: data.job.description, screeningQuestions: data.job.screeningQuestions });
  await db.update(schema.jobs).set({ status, ...(data.job.status === "draft" ? { publishedAt: new Date() } : {}) })
    .where(eq(schema.jobs.id, data.job.id));
  await audit(user.id, `job.${status}`, "job", data.job.id);
  if (status === "open" && data.job.status === "draft") queueJobAlerts(data.job.id); // first publish only
  return ok({ status });
});
