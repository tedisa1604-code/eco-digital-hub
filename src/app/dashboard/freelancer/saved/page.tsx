import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { formatMoney } from "@/lib/validators";
import { getT } from "@/i18n/server";
import { Empty, StatusBadge } from "@/components/ui";
import { SaveJobButton } from "@/components/market/job-actions";
export const dynamic = "force-dynamic";
export default async function Saved() {
  const [user, t] = await Promise.all([pageUser("freelancer"), getT()]);
  const j = schema.jobs;
  const rows = await db.select({ id: j.id, title: j.title, status: j.status, min: j.budgetMin, max: j.budgetMax, cur: j.currency, type: j.projectType })
    .from(schema.savedJobs).innerJoin(j, eq(j.id, schema.savedJobs.jobId)).where(eq(schema.savedJobs.userId, user.id)).orderBy(desc(schema.savedJobs.createdAt));
  return (<div><h1 className="mb-6 text-2xl">{t("savedPage.title")}</h1>
    {rows.length ? <ul className="space-y-3">{rows.map((r) => (
      <li key={r.id} className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div><Link href={`/jobs/${r.id}`} className="font-semibold text-navy">{r.title}</Link>
          <p className="text-sm">{t(`labels.projectType.${r.type}`)} · {formatMoney(r.min, r.cur)}–{formatMoney(r.max, r.cur)} {r.status !== "open" && <StatusBadge status={r.status} label={t(`labels.jobStatus.${r.status}`)} />}</p></div>
        <SaveJobButton jobId={r.id} saved /></li>))}</ul>
      : <Empty title={t("savedPage.emptyTitle")}><Link href="/jobs" className="font-semibold text-brand">{t("savedPage.emptyLink")}</Link> {t("savedPage.emptyBody")}</Empty>}
  </div>);
}
