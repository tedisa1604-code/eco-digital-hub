import { and, eq, inArray, isNull } from "drizzle-orm";
import { unsentEntries } from "@/lib/time";
import { db, schema } from "@/db";
import { handler, ok, requireUser, limit, HttpError, readForm } from "@/lib/api";
import { loadContract, assertStatus } from "@/lib/contracts";
import { saveUpload } from "@/lib/storage";
import { audit, notify } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
/** Freelancer submits work (optionally a file; hours for hourly contracts; a milestone for milestone contracts). */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const { c, role } = await loadContract((await params).id, user);
  if (role !== "freelancer") throw new HttpError(403, "Only the freelancer can submit work");
  assertStatus(c, ["active", "revision_requested"], "submit work");
  await limit(`submit:${user.id}`, 30, 3600);
  const form = await readForm(req);
  const message = String(form.get("message") ?? "").trim();
  if (message.length < 5 || message.length > 5000) throw new HttpError(422, "Describe what you're submitting (5–5000 characters)");
  const [pending] = await db.select({ id: schema.workSubmissions.id }).from(schema.workSubmissions)
    .where(and(eq(schema.workSubmissions.contractId, c.id), eq(schema.workSubmissions.status, "submitted")));
  if (pending) throw new HttpError(409, "Your previous submission is still waiting for the client's review");

  let milestoneId: string | null = null;
  if (c.paymentType === "milestone") {
    milestoneId = String(form.get("milestoneId") ?? "");
    const [m] = await db.select().from(schema.milestones).where(and(eq(schema.milestones.id, milestoneId), eq(schema.milestones.contractId, c.id)));
    if (!m) throw new HttpError(422, "Choose the milestone you're submitting");
    if (!["pending", "funded"].includes(m.status)) throw new HttpError(409, "That milestone has already been submitted or approved");
  }
  let hours: string | null = null;
  let entryIds: string[] = [];
  if (c.paymentType === "hourly" && form.get("fromDiary") === "1") {
    // Hours come from the work diary: every entry not yet sent goes out with this submission.
    const entries = await unsentEntries(c.id);
    if (!entries.length) throw new HttpError(422, "Log your time in the work diary first");
    entryIds = entries.map((e) => e.id);
    hours = (entries.reduce((t, e) => t + e.minutes, 0) / 60).toFixed(2);
  } else if (c.paymentType === "hourly") {
    const h = Number(form.get("hours"));
    if (!Number.isFinite(h) || h <= 0 || h > (c.weeklyHourLimit ?? 168)) throw new HttpError(422, `Enter hours between 0 and ${c.weeklyHourLimit ?? 168}`, undefined, ["errorsDyn.hoursRange", { n: c.weeklyHourLimit ?? 168 }]);
    hours = h.toFixed(2);
  }
  const file = form.get("file");
  const stored = file instanceof File && file.size > 0 ? await saveUpload(file, `contracts/${c.id}`) : null;

  const [s] = await db.transaction(async (tx) => {
    const ins = await tx.insert(schema.workSubmissions).values({ contractId: c.id, milestoneId, message, hours,
      storageKey: stored?.storageKey, fileName: stored?.fileName, mimeType: stored?.mimeType }).returning();
    await tx.update(schema.contracts).set({ status: "submitted_for_review" }).where(eq(schema.contracts.id, c.id));
    if (entryIds.length) await tx.update(schema.timeEntries).set({ submissionId: ins[0].id })
      .where(and(inArray(schema.timeEntries.id, entryIds), isNull(schema.timeEntries.submissionId)));
    if (milestoneId) await tx.update(schema.milestones).set({ status: "submitted" }).where(eq(schema.milestones.id, milestoneId));
    return ins;
  });
  await audit(user.id, "contract.work_submitted", "contract", c.id, { submissionId: s.id });
  await notify(c.clientId, "contract.work_submitted", { title: ["notif.workSubmittedTitle", { title: c.title }], body: ["notif.workSubmittedBody", { name: user.fullName }] }, `/dashboard/contracts/${c.id}`);
  return ok({ submission: { id: s.id } }, 201);
});
