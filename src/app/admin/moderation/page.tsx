import Link from "next/link";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { ReportDecision } from "@/components/safety/report";
import { Empty, StatusBadge } from "@/components/ui";
import { getT, getLocale } from "@/i18n/server";
import { formatDate } from "@/i18n/dates";

export const dynamic = "force-dynamic";
export async function generateMetadata() { return { title: (await getT())("moderation.title"), robots: { index: false } }; }

/** Reports from members: what was reported, by whom, the subject's history, and a recorded decision. */
export default async function Moderation() {
  const [user, t, locale] = await Promise.all([pageUser(["admin", "moderator"]), getT(), getLocale()]);
  const r = schema.reports, rep = alias(schema.users, "rep"), sub = alias(schema.users, "sub"), hb = alias(schema.users, "hb");
  const rows = await db.select({ r, reporter: rep.fullName, subject: sub.fullName, subjectStatus: sub.status, subjectRole: sub.primaryRole, handler: hb.fullName })
    .from(r).innerJoin(rep, eq(rep.id, r.reporterId)).leftJoin(sub, eq(sub.id, r.subjectUserId)).leftJoin(hb, eq(hb.id, r.handledBy))
    .orderBy(sql`${r.status} = 'open' desc`, desc(r.createdAt)).limit(200);
  // How many reports each subject has had in total — repeat reports are a strong signal.
  const subjects = [...new Set(rows.map((x) => x.r.subjectUserId).filter(Boolean))] as string[];
  const counts = new Map(subjects.length ? (await db.select({ id: r.subjectUserId, n: sql<number>`count(*)::int` }).from(r).where(inArray(r.subjectUserId, subjects)).groupBy(r.subjectUserId)).map((c) => [c.id!, c.n]) : []);
  // Previews of what was reported.
  const ids = (k: string) => rows.filter((x) => x.r.targetType === k).map((x) => x.r.targetId);
  const jobs = new Map(ids("job").length ? (await db.select({ id: schema.jobs.id, title: schema.jobs.title, removed: schema.jobs.removedByAdmin }).from(schema.jobs).where(inArray(schema.jobs.id, ids("job")))).map((j) => [j.id, j]) : []);
  const msgs = new Map(ids("message").length ? (await db.select({ id: schema.messages.id, body: schema.messages.body, file: schema.messages.attachmentName, at: schema.messages.createdAt }).from(schema.messages).where(inArray(schema.messages.id, ids("message")))).map((m) => [m.id, m]) : []);
  const open = rows.filter((x) => x.r.status === "open");
  const isAdmin = user.roles.includes("admin");
  return (
    <div className="space-y-6">
      <h1 className="text-2xl">{t("moderation.title")}</h1>
      <p className="max-w-3xl text-sm">{t(isAdmin ? "moderation.introAdmin" : "moderation.introMod")}</p>
      <h2 className="text-lg">{t("moderation.open", { n: open.length })}</h2>
      {rows.length === 0 && <Empty title={t("moderation.none")} />}
      <ul className="space-y-3">{rows.map(({ r: x, reporter, subject, subjectStatus, subjectRole, handler }) => {
        const job = jobs.get(x.targetId), msg = msgs.get(x.targetId);
        return (
          <li key={x.id} className={`card p-5 ${x.status === "open" ? "border-gold" : "bg-canvas"}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs uppercase text-slate-500">{t(`moderation.t_${x.targetType}`)} · {formatDate(x.createdAt, locale)} · {t("moderation.by", { name: reporter })}</p>
                <p className="mt-1 font-semibold text-navy">{t(`moderation.r_${x.reason}`)}</p>
                {x.details && <p className="mt-1 whitespace-pre-wrap text-sm">{x.details}</p>}
              </div>
              <StatusBadge status={x.status === "open" ? "submitted" : x.status === "actioned" ? "accepted" : "withdrawn"} label={t(`moderation.s_${x.status}`)} />
            </div>
            <div className="mt-3 rounded-lg bg-canvas p-3 text-sm">
              {x.targetType === "job" && (job ? <Link href={`/jobs/${job.id}`} className="font-semibold text-brand">{job.title}</Link> : t("moderation.gone"))}
              {x.targetType === "job" && job?.removed && <span className="ml-2 text-xs font-semibold text-red-700">{t("moderation.removed")}</span>}
              {x.targetType === "message" && (msg ? <><q className="whitespace-pre-wrap">{msg.body || "—"}</q>{msg.file && <span className="block text-xs text-slate-500">📎 {msg.file}</span>}</> : t("moderation.gone"))}
              {subject && <p className="mt-2 text-xs">{t("moderation.subject")}: <Link href={subjectRole === "freelancer" ? `/freelancers/${x.subjectUserId}` : isAdmin ? `/admin/users?q=${encodeURIComponent(subject)}` : "#"} className="font-semibold text-navy">{subject}</Link>
                {" · "}{t(`labels.role.${subjectRole}`)} · {t(`moderation.acct_${subjectStatus}`)} · {t("moderation.reportsTotal", { n: counts.get(x.subjectUserId!) ?? 1 })}</p>}
            </div>
            {x.status === "open" ? <div className="mt-3"><ReportDecision id={x.id} /></div>
              : <p className="mt-3 text-xs text-slate-500">{t("moderation.decided", { name: handler ?? "—", date: x.handledAt ? formatDate(x.handledAt, locale) : "" })}: {x.resolutionNote}</p>}
          </li>);
      })}</ul>
    </div>
  );
}
