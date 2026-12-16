import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError, limit } from "@/lib/api";
import { loadContract } from "@/lib/contracts";
import { timeEntrySchema } from "@/lib/validators";
import { assertDiaryOpen, assertWeeklyLimit, assertWorkDate, diaryFor, runningTimer } from "@/lib/time";

type Ctx = { params: Promise<{ id: string }> };
/** The work diary of an hourly contract: both parties (and administrators) can read it. */
export const GET = handler<Ctx>(async (_req, { params }) => {
  const user = await requireUser();
  const { c, role } = await loadContract((await params).id, user);
  if (c.paymentType !== "hourly") throw new HttpError(404, "Not found");
  const timer = role === "freelancer" ? await runningTimer(c.id, user.id) : null;
  return ok({ ...(await diaryFor(c.id)), weeklyHourLimit: c.weeklyHourLimit, timer: timer && { startedAt: timer.startedAt, memo: timer.memo } });
});

/** The freelancer logs time by hand. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const { c, role } = await loadContract((await params).id, user);
  if (role !== "freelancer") throw new HttpError(403, "Only the freelancer can log time");
  assertDiaryOpen(c);
  await limit(`diary:${user.id}`, 120, 3600);
  const { workDate, hours, memo } = await body(req, timeEntrySchema);
  const minutes = Math.round(hours * 60);
  assertWorkDate(c, workDate);
  await assertWeeklyLimit(c, workDate, minutes);
  const [e] = await db.insert(schema.timeEntries).values({ contractId: c.id, freelancerId: user.id, workDate, minutes, memo, source: "manual" }).returning({ id: schema.timeEntries.id });
  return ok({ entry: { id: e.id } }, 201);
});
