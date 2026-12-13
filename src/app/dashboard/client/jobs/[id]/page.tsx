import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { getJob } from "@/lib/jobs";
import { formatMoney, LABELS } from "@/lib/validators";
import { Alert, StatusBadge } from "@/components/ui";
import { AttachmentManager, JobStatusControls, ProposalPipeline } from "@/components/dash/client-job-tools";

export const dynamic = "force-dynamic";
export default async function ClientJob({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const posted = (await searchParams).posted;
  const user = await pageUser("client");
  const d = await getJob((await params).id, { id: user.id, roles: [] });
  if (!d?.isOwner) notFound();
  const { job } = d;
  const p = schema.proposals;
  const proposals = await db.select({ id: p.id, status: p.status, bidAmount: p.bidAmount, currency: p.currency, deliveryDays: p.deliveryDays,
    coverLetter: p.coverLetter, answers: p.answers, createdAt: p.createdAt,
    freelancer: { id: schema.users.id, fullName: schema.users.fullName, country: schema.users.country, avatarUrl: schema.users.avatarUrl,
      title: schema.freelancerProfiles.title, verifiedAt: schema.freelancerProfiles.verifiedAt } })
    .from(p).innerJoin(schema.users, eq(schema.users.id, p.freelancerId)).leftJoin(schema.freelancerProfiles, eq(schema.freelancerProfiles.userId, p.freelancerId))
    .where(and(eq(p.jobId, job.id), sql`${p.status} <> 'withdrawn'`)).orderBy(desc(p.createdAt));
  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm"><Link href="/dashboard/client/jobs" className="text-brand">My jobs</Link> / {job.title}</nav>
      {posted === "1" && <Alert kind="success">Your job is live. Freelancers can now find it and send proposals — we’ll notify you when they do.</Alert>}
      {posted === "0" && <Alert kind="info">Saved as a draft. Publish it when you’re ready.</Alert>}
      {job.removedByAdmin && <Alert kind="warning">An administrator removed this job from public listings. Check your notifications for the reason.</Alert>}
      <div className="card p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h1 className="text-2xl">{job.title}</h1>
            <p className="mt-1 text-sm"><StatusBadge status={job.status} label={LABELS.jobStatus[job.status]} /> · {d.category.name} · {LABELS.projectType[job.projectType]} · {formatMoney(job.budgetMin, job.currency)}–{formatMoney(job.budgetMax, job.currency)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {job.status !== "closed" && <Link href={`/dashboard/client/jobs/${job.id}/edit`} className="btn-secondary no-underline">Edit</Link>}
            <Link href={`/jobs/${job.id}`} className="btn-secondary no-underline">View public page</Link>
          </div>
        </div>
        <div className="mt-4"><JobStatusControls jobId={job.id} status={job.status} /></div>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <section className="card p-6" aria-labelledby="pr-h"><h2 id="pr-h" className="mb-4 text-lg">Proposals received ({proposals.length})</h2>
          <ProposalPipeline proposals={JSON.parse(JSON.stringify(proposals))} questions={job.screeningQuestions} jobId={job.id} hiring={["open", "paused"].includes(job.status) && !job.removedByAdmin} /></section>
        <section className="card h-fit p-6" aria-labelledby="att-h"><h2 id="att-h" className="mb-3 text-lg">Attachments</h2>
          {job.status === "closed" ? <p className="text-sm">{d.attachments.length} files</p> : <AttachmentManager jobId={job.id} items={d.attachments} />}</section>
      </div>
    </div>
  );
}
