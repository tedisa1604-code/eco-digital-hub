import Link from "next/link";
import { and, desc, eq, ilike, count, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { flat, qs, type SP } from "@/lib/params";
import { formatMoney } from "@/lib/validators";
import { getT } from "@/i18n/server";

import { Pagination, StatusBadge, timeAgo } from "@/components/ui";
import { JobModeration, JobFeature } from "@/components/admin/actions";
export const dynamic = "force-dynamic";
export default async function AdminJobs({ searchParams }: { searchParams: SP }) {
  const [user, t] = await Promise.all([pageUser(["admin", "moderator"]), getT()]);
  const isAdmin = user.roles.includes("admin");
  const raw = await flat(searchParams); const page = Math.max(1, Number(raw.page) || 1);
  const j = schema.jobs; const where: SQL[] = [];
  if (raw.q) where.push(ilike(j.title, `%${raw.q.replace(/[%_]/g, "")}%`));
  if (["draft", "open", "paused", "closed", "in_progress", "completed", "cancelled"].includes(raw.status)) where.push(eq(j.status, raw.status as "open"));
  if (raw.removed === "1") where.push(eq(j.removedByAdmin, true));
  const [rows, [{ total }]] = await Promise.all([
    db.select({ id: j.id, title: j.title, status: j.status, removed: j.removedByAdmin, featured: sql<boolean>`coalesce(${j.featuredUntil} > now(), false)`, at: j.createdAt, max: j.budgetMax, cur: j.currency, client: schema.users.email })
      .from(j).innerJoin(schema.users, eq(schema.users.id, j.clientId)).where(and(...where)).orderBy(desc(j.createdAt)).limit(25).offset((page - 1) * 25),
    db.select({ total: count() }).from(j).where(and(...where)),
  ]);
  return (<div className="space-y-4">
    <h1 className="text-2xl">{t("admin.jobsTitle")}</h1>
    <form className="card grid gap-3 p-4 sm:grid-cols-[1fr_160px_180px_auto]" role="search">
      <label className="sr-only" htmlFor="jq">{t("admin.searchJobs")}</label><input id="jq" name="q" defaultValue={raw.q} placeholder={t("admin.jobTitle")} className="input" />
      <label className="sr-only" htmlFor="js">{t("admin.status")}</label><select id="js" name="status" defaultValue={raw.status ?? ""} className="input"><option value="">{t("admin.anyStatus")}</option>{["draft", "open", "paused", "in_progress", "completed", "closed", "cancelled"].map((k) => <option key={k} value={k}>{t(`labels.jobStatus.${k}`)}</option>)}</select>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="removed" value="1" defaultChecked={raw.removed === "1"} className="h-4 w-4 accent-brand" />{t("admin.removedOnly")}</label>
      <button className="btn-primary">{t("common.filter")}</button>
    </form>
    <div className="card overflow-x-auto"><table className="w-full min-w-[760px] text-start text-sm">
      <thead className="border-b border-slate-200 text-xs uppercase text-slate-500"><tr><th scope="col" className="p-3">{t("admin.job")}</th><th scope="col" className="p-3">{t("admin.client")}</th><th scope="col" className="p-3">{t("admin.status")}</th><th scope="col" className="p-3">{t("admin.budget")}</th><th scope="col" className="p-3">{t("admin.posted")}</th><th scope="col" className="p-3">{t("admin.moderation")}</th></tr></thead>
      <tbody className="divide-y divide-slate-100">{rows.map((r) => (
        <tr key={r.id}><td className="p-3"><Link href={`/jobs/${r.id}`} className="font-semibold text-navy">{r.title}</Link>{r.removed && <span className="badge ms-2 bg-red-100 text-red-800">{t("admin.removed")}</span>}{r.featured && <span className="badge ms-2 bg-gold/30 text-navy">★ {t("jobs.featured")}</span>}</td>
          <td className="p-3">{r.client}</td><td className="p-3"><StatusBadge status={r.status} label={t(`labels.jobStatus.${r.status}`)} /></td><td className="p-3">{t("admin.upTo", { amount: formatMoney(r.max, r.cur) })}</td><td className="p-3">{timeAgo(r.at, t)}</td>
          <td className="p-3"><JobModeration id={r.id} removed={r.removed} />{isAdmin && r.status === "open" && !r.removed && <JobFeature id={r.id} featured={r.featured} />}</td></tr>))}</tbody>
    </table></div>
    <Pagination page={page} pages={Math.max(1, Math.ceil(total / 25))} href={(p) => "/admin/jobs" + qs(raw, { page: p })} t={t} />
  </div>);
}
