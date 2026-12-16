import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { loadContract } from "@/lib/contracts";
import { timerSchema } from "@/lib/validators";
import { DIARY, assertDiaryOpen, assertWeeklyLimit, runningTimer, todayEAT } from "@/lib/time";

type Ctx = { params: Promise<{ id: string }> };
/**
 * Start / stop timer. The start time is kept on the server, so closing the browser doesn't lose it.
 * Stopping turns it into a diary entry dated today (EAT), at most 12 hours, within the weekly limit.
 */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const { c, role } = await loadContract((await params).id, user);
  if (role !== "freelancer") throw new HttpError(403, "Only the freelancer can log time");
  assertDiaryOpen(c);
  const { action, memo } = await body(req, timerSchema);
  const running = await runningTimer(c.id, user.id);
  const where = and(eq(schema.timeTimers.contractId, c.id), eq(schema.timeTimers.userId, user.id));
  if (action === "start") {
    if (running) throw new HttpError(409, "A timer is already running");
    await db.insert(schema.timeTimers).values({ contractId: c.id, userId: user.id, startedAt: new Date(), memo: memo || null }).onConflictDoNothing();
    return ok({ running: true }, 201);
  }
  if (!running) throw new HttpError(409, "No timer is running");
  if (action === "discard") { await db.delete(schema.timeTimers).where(where); return ok({ running: false }); }
  const text = (memo || running.memo || "").trim();
  if (text.length < 3) throw new HttpError(422, "Describe what you worked on (at least 3 characters)");
  const minutes = Math.min(DIARY.maxTimerMinutes, Math.round((Date.now() - running.startedAt.getTime()) / 60_000));
  if (minutes < 1) { await db.delete(schema.timeTimers).where(where); return ok({ running: false, minutes: 0 }); }
  const workDate = todayEAT();
  await assertWeeklyLimit(c, workDate, minutes);
  await db.transaction(async (tx) => {
    await tx.insert(schema.timeEntries).values({ contractId: c.id, freelancerId: user.id, workDate, minutes, memo: text.slice(0, 500), source: "timer" });
    await tx.delete(schema.timeTimers).where(where);
  });
  return ok({ running: false, minutes });
});
