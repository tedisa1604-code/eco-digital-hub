import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { loadContract } from "@/lib/contracts";
import { timeEntryEditSchema } from "@/lib/validators";
import { assertDiaryOpen, assertWeeklyLimit, assertWorkDate } from "@/lib/time";

type Ctx = { params: Promise<{ id: string; entryId: string }> };
/** Entries can be changed or removed until the hours are sent to the client. */
async function load(user: { id: string; roles: string[] }, id: string, entryId: string) {
  const { c, role } = await loadContract(id, user as never);
  if (role !== "freelancer") throw new HttpError(403, "Only the freelancer can log time");
  assertDiaryOpen(c);
  if (!/^[0-9a-f-]{36}$/i.test(entryId)) throw new HttpError(404, "Time entry not found");
  const [e] = await db.select().from(schema.timeEntries).where(and(eq(schema.timeEntries.id, entryId), eq(schema.timeEntries.contractId, c.id)));
  if (!e) throw new HttpError(404, "Time entry not found");
  if (e.submissionId) throw new HttpError(409, "These hours were already sent to the client");
  return { c, e };
}

export const PATCH = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const { id, entryId } = await params;
  const { c, e } = await load(user, id, entryId);
  const input = await body(req, timeEntryEditSchema);
  const workDate = input.workDate ?? e.workDate;
  const minutes = input.hours != null ? Math.round(input.hours * 60) : e.minutes;
  if (input.workDate) assertWorkDate(c, workDate);
  await assertWeeklyLimit(c, workDate, minutes, e.id);
  await db.update(schema.timeEntries).set({ workDate, minutes, memo: input.memo ?? e.memo })
    .where(and(eq(schema.timeEntries.id, e.id), isNull(schema.timeEntries.submissionId)));
  return ok({ ok: true });
});

export const DELETE = handler<Ctx>(async (_req, { params }) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const { id, entryId } = await params;
  const { e } = await load(user, id, entryId);
  await db.delete(schema.timeEntries).where(and(eq(schema.timeEntries.id, e.id), isNull(schema.timeEntries.submissionId)));
  return ok({ ok: true });
});
