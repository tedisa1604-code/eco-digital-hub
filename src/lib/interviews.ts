import "server-only";
import { and, desc, eq, gte, isNull, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { notify } from "@/lib/audit";

/** "5 Jan 2027, 14:00 (Ethiopia time)" — interview times are always stated in Addis Ababa time. */
export const whenText = (d: Date) =>
  `${new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Addis_Ababa", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d)} (EAT)`;

/** A "2027-01-05T14:00" value typed in Ethiopia time, as a real instant. */
export const fromAddisLocal = (v: string) => new Date(`${v}:00+03:00`);

/** All interviews for a person (as client or freelancer), newest scheduled first. */
export async function interviewsFor(userId: string) {
  const i = schema.interviews, p = schema.proposals, j = schema.jobs;
  const cl = alias(schema.users, "cl"), fl = alias(schema.users, "fl");
  return db.select({ i, proposalId: p.id, jobId: j.id, jobTitle: j.title, clientId: j.clientId, freelancerId: p.freelancerId, client: cl.fullName, freelancer: fl.fullName })
    .from(i).innerJoin(p, eq(p.id, i.proposalId)).innerJoin(j, eq(j.id, p.jobId))
    .innerJoin(cl, eq(cl.id, j.clientId)).innerJoin(fl, eq(fl.id, p.freelancerId))
    .where(or(eq(j.clientId, userId), eq(p.freelancerId, userId))).orderBy(desc(i.scheduledAt)).limit(200);
}

/** The interview with both parties, or null. */
export async function interviewWithParties(id: string) {
  const i = schema.interviews, p = schema.proposals, j = schema.jobs;
  const [r] = await db.select({ i, jobTitle: j.title, jobId: j.id, clientId: j.clientId, freelancerId: p.freelancerId, proposalStatus: p.status })
    .from(i).innerJoin(p, eq(p.id, i.proposalId)).innerJoin(j, eq(j.id, p.jobId)).where(eq(i.id, id));
  return r ?? null;
}

/** One reminder to both people for interviews starting in the next 2 hours. Claimed first so it is never sent twice. */
export async function runInterviewReminders() {
  const now = new Date(), soon = new Date(Date.now() + 2 * 3600_000);
  const due = await db.select({ id: schema.interviews.id }).from(schema.interviews).where(and(
    eq(schema.interviews.status, "scheduled"), sql`${schema.interviews.response} <> 'declined'`, isNull(schema.interviews.reminderSentAt),
    gte(schema.interviews.scheduledAt, now), lte(schema.interviews.scheduledAt, soon)));
  for (const d of due) {
    const claimed = await db.update(schema.interviews).set({ reminderSentAt: new Date() })
      .where(and(eq(schema.interviews.id, d.id), isNull(schema.interviews.reminderSentAt))).returning({ id: schema.interviews.id });
    if (!claimed.length) continue;
    const r = await interviewWithParties(d.id);
    if (!r?.i.scheduledAt) continue;
    for (const uid of [r.clientId, r.freelancerId])
      await notify(uid, "interview.reminder", { title: ["notif.interviewSoonTitle", { title: r.jobTitle }], body: ["notif.interviewSoonBody", { when: whenText(r.i.scheduledAt) }] }, "/dashboard/interviews");
  }
  return due.length;
}

/** iCalendar file so people can add the interview to their phone or computer calendar. */
export function ics(r: { id: string; start: Date; minutes: number; title: string; details: string }) {
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/[,;]/g, (m) => `\\${m}`).replace(/\r?\n/g, "\\n");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Eco Digital Hub//Interviews//EN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    `UID:${r.id}@eco-digital-hub`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(r.start)}`, `DTEND:${f(new Date(r.start.getTime() + r.minutes * 60_000))}`,
    `SUMMARY:${esc(`Interview: ${r.title}`)}`, `DESCRIPTION:${esc(r.details)}`, "BEGIN:VALARM", "TRIGGER:-PT30M", "ACTION:DISPLAY", "DESCRIPTION:Interview reminder", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].join("\r\n");
}
