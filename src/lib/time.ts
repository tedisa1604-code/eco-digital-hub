import "server-only";
import { and, asc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { HttpError } from "./api";
import type { Contract } from "./contracts";

/** Work diary rules. Dates are Ethiopian time (EAT); weeks run Monday to Sunday. */
export const DIARY = { backDays: 14, maxTimerMinutes: 12 * 60 };
export const DIARY_STATUSES: Contract["status"][] = ["active", "submitted_for_review", "revision_requested"];

/** Today's date in Addis Ababa as YYYY-MM-DD. */
export function todayEAT(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Addis_Ababa", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
const toUTC = (d: string) => new Date(`${d}T00:00:00Z`);
const fmt = (d: Date) => d.toISOString().slice(0, 10);
export function addDays(d: string, n: number) { const x = toUTC(d); x.setUTCDate(x.getUTCDate() + n); return fmt(x); }
/** Monday of the week that holds `d`. */
export function weekStart(d: string) { const x = toUTC(d); const dow = (x.getUTCDay() + 6) % 7; x.setUTCDate(x.getUTCDate() - dow); return fmt(x); }

export function assertDiaryOpen(c: Contract) {
  if (c.paymentType !== "hourly") throw new HttpError(409, "The work diary is only for hourly contracts");
  if (!DIARY_STATUSES.includes(c.status)) throw new HttpError(409, "Time can only be logged while the contract is running");
}

/** Checks a date for a new entry: not in the future, not more than two weeks back, not before the contract started. */
export function assertWorkDate(c: Contract, workDate: string) {
  const today = todayEAT();
  if (workDate > today) throw new HttpError(422, "You can't log time for a future date");
  if (workDate < addDays(today, -DIARY.backDays)) throw new HttpError(422, "You can only log time for the last 14 days");
  const started = c.acceptedAt ? todayEAT(c.acceptedAt) : null;
  if (started && workDate < started) throw new HttpError(422, "You can't log time from before the contract started");
}

/** Keeps a week within the contract's weekly hour limit. `exceptId` leaves out an entry being edited. */
export async function assertWeeklyLimit(c: Contract, workDate: string, minutes: number, exceptId?: string) {
  if (!c.weeklyHourLimit) return;
  const start = weekStart(workDate), end = addDays(start, 6);
  const [{ total }] = await db.select({ total: sql<number>`coalesce(sum(${schema.timeEntries.minutes}), 0)::int` }).from(schema.timeEntries)
    .where(and(eq(schema.timeEntries.contractId, c.id), gte(schema.timeEntries.workDate, start), lte(schema.timeEntries.workDate, end),
      exceptId ? sql`${schema.timeEntries.id} <> ${exceptId}` : undefined));
  if (total + minutes > c.weeklyHourLimit * 60) {
    throw new HttpError(422, "This would go over the contract's weekly hour limit", undefined, ["errorsDyn.weeklyLimit", { n: c.weeklyHourLimit }]);
  }
}

export type DiaryEntry = { id: string; workDate: string; minutes: number; memo: string; source: string; submissionId: string | null; submissionStatus: string | null };

/** Every entry on a contract, newest week first, with the status of the submission it went out in. */
export async function diaryFor(contractId: string) {
  const rows = await db.select({ id: schema.timeEntries.id, workDate: schema.timeEntries.workDate, minutes: schema.timeEntries.minutes,
    memo: schema.timeEntries.memo, source: schema.timeEntries.source, submissionId: schema.timeEntries.submissionId, submissionStatus: schema.workSubmissions.status })
    .from(schema.timeEntries).leftJoin(schema.workSubmissions, eq(schema.workSubmissions.id, schema.timeEntries.submissionId))
    .where(eq(schema.timeEntries.contractId, contractId)).orderBy(asc(schema.timeEntries.workDate), asc(schema.timeEntries.createdAt));
  const weeks = new Map<string, { start: string; end: string; minutes: number; entries: DiaryEntry[] }>();
  for (const r of rows) {
    const ws = weekStart(r.workDate);
    const w = weeks.get(ws) ?? { start: ws, end: addDays(ws, 6), minutes: 0, entries: [] };
    w.minutes += r.minutes; w.entries.push(r); weeks.set(ws, w);
  }
  const unsentMinutes = rows.filter((r) => !r.submissionId).reduce((s, r) => s + r.minutes, 0);
  return { weeks: [...weeks.values()].reverse(), unsentMinutes };
}

export async function runningTimer(contractId: string, userId: string) {
  const [t] = await db.select().from(schema.timeTimers).where(and(eq(schema.timeTimers.contractId, contractId), eq(schema.timeTimers.userId, userId)));
  return t ?? null;
}

/** Unsent entries, used when the freelancer sends their hours to the client. */
export async function unsentEntries(contractId: string) {
  return db.select({ id: schema.timeEntries.id, minutes: schema.timeEntries.minutes }).from(schema.timeEntries)
    .where(and(eq(schema.timeEntries.contractId, contractId), isNull(schema.timeEntries.submissionId)));
}
