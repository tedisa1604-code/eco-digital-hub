import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { getJob } from "@/lib/jobs";
import { formatMoney } from "@/lib/validators";
import { getT, getLocale } from "@/i18n/server";
import { Alert, StatusBadge } from "@/components/ui";
import { AttachmentManager, JobStatusControls, ProposalPipeline } from "@/components/dash/client-job-tools";
import { catName } from "@/i18n/categories";
import { reputationFor } from "@/lib/reputation";

export const dynamic = "force-dynamic";
export default async function ClientJob({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const posted = (await searchParams).posted;
  const [user, t, locale] = await Promise.all([pageUser("client"), getT(), getLocale()]);
  const d = await getJob((await params).id, { id: user.id, roles: [] });
  if (!d?.isOwner) notFound();
  const { job } = d;
  const p = schema.proposals;
  const proposals = await db.select({ id: p.id, status: p.status, bidAmount: p.bidAmount, currency: p.currency, deliveryDays: p.deliveryDays,
    coverLetter: p.coverLetter, answers: p.answers, createdAt: p.createdAt,
    agency: { id: schema.agencies.id, name: schema.agencies.name, verifiedAt: schema.agencies.verifiedAt },
    freelancer: { id: schema.users.id, fullName: schema.users.fullName, country: schema.users.country, avatarUrl: schema.users.avatarUrl,
      title: schema.freelancerProfiles.title, headline: schema.freelancerProfiles.headline, verifiedAt: schema.freelancerProfiles.verifiedAt } })
    .from(p).innerJoin(schema.users, eq(schema.users.id, p.freelancerId)).leftJoin(schema.freelancerProfiles, eq(schema.freelancerProfiles.userId, p.freelancerId))
    .leftJoin(schema.agencies, eq(schema.agencies.id, p.agencyId))
    .where(and(eq(p.jobId, job.id), sql`${p.status} <> 'withdrawn'`)).orderBy(desc(p.createdAt))
    .then(async (rows) => { const reps = await reputationFor(rows.map((r) => r.freelancer.id)); return rows.map((r) => ({ ...r, rep: reps[r.freelancer.id] ?? null })); });
  return (
    <div className="space-y-6">
      <nav aria-label={t("common.breadcrumb")} className="text-sm"><Link href="/dashboard/client/jobs" className="text-brand underline underline-offset-2">{t("clientJob.myJobs")}</Link> / {job.title}</nav>
      {posted === "1" && <Alert kind="success">{t("clientJob.posted")}</Alert>}
      {posted === "0" && <Alert kind="info">{t("clientJob.draftSaved")}</Alert>}
      {job.removedByAdmin && <Alert kind="warning">{t("clientJob.removed")}</Alert>}
      <div className="card p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h1 className="text-2xl">{job.title}</h1>
            <p className="mt-1 text-sm"><StatusBadge status={job.status} label={t(`labels.jobStatus.${job.status}`)} /> · {catName(d.category.name, locale)} · {t(`labels.projectType.${job.projectType}`)} · {formatMoney(job.budgetMin, job.currency)}–{formatMoney(job.budgetMax, job.currency)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!["closed", "completed", "cancelled", "in_progress"].includes(job.status) && <Link href={`/dashboard/client/jobs/${job.id}/edit`} className="btn-secondary no-underline">{t("clientJob.edit")}</Link>}
            <Link href={`/jobs/${job.id}`} className="btn-secondary no-underline">{t("clientJob.viewPublic")}</Link>
          </div>
        </div>
        <div className="mt-4"><JobStatusControls jobId={job.id} status={job.status} /></div>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <section className="card p-6" aria-labelledby="pe-h"><h2 id="pe-h" className="mb-4 text-lg">{t("clientJob.proposalsReceived", { n: proposals.length })}</h2>
          <ProposalPipeline proposals={JSON.parse(JSON.stringify(proposals))} questions={job.screeningQuestions} jobId={job.id} hiring={["open", "paused"].includes(job.status) && !job.removedByAdmin} /></section>
        <section className="card h-fit p-6" aria-labelledby="att-h"><h2 id="att-h" className="mb-3 text-lg">{t("clientJob.attachments")}</h2>
          {["closed", "completed", "cancelled"].includes(job.status) ? <p className="text-sm">{t("clientJob.filesCount", { n: d.attachments.length })}</p> : <AttachmentManager jobId={job.id} items={d.attachments} />}</section>
      </div>
    </div>
  );
}
