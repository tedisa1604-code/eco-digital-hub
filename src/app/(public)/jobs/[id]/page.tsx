import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { getJob } from "@/lib/jobs";
import { formatMoney, LABELS } from "@/lib/validators";
import { Alert, StatusBadge, timeAgo } from "@/components/ui";
import { ProposalForm, SaveJobButton, WithdrawButton } from "@/components/market/job-actions";

export const dynamic = "force-dynamic";

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  const data = await getJob((await params).id, user);
  if (!data) notFound();
  const { job, category, client, attachments, skills, proposals, clientJobs, isOwner, clientRating, clientHires } = data;
  const isFreelancer = !!user?.roles.includes("freelancer");
  let mine: typeof schema.proposals.$inferSelect | undefined, saved = false, portfolio: { id: string; title: string }[] = [];
  if (isFreelancer) {
    [mine] = await db.select().from(schema.proposals).where(and(eq(schema.proposals.jobId, job.id), eq(schema.proposals.freelancerId, user!.id)));
    saved = !!(await db.select().from(schema.savedJobs).where(and(eq(schema.savedJobs.jobId, job.id), eq(schema.savedJobs.userId, user!.id))))[0];
    portfolio = await db.select({ id: schema.portfolios.id, title: schema.portfolios.title }).from(schema.portfolios).where(eq(schema.portfolios.freelancerId, user!.id));
  }
  const canApply = isFreelancer && job.status === "open" && (!mine || mine.status === "withdrawn");

  return (
    <div className="container-page py-10">
      <nav aria-label="Breadcrumb" className="text-sm"><Link href="/jobs" className="text-brand">Find work</Link> / <span>{category.name}</span></nav>
      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_320px]">
        <article className="space-y-6">
          <div className="card p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h1 className="text-2xl md:text-3xl">{job.title}</h1>
              {job.status !== "open" && <StatusBadge status={job.status} label={LABELS.jobStatus[job.status]} />}
            </div>
            {job.removedByAdmin && <div className="mt-3"><Alert kind="warning">This job was removed by an administrator and is hidden from the public.</Alert></div>}
            <p className="mt-2 text-sm text-slate-500">{job.publishedAt ? `Posted ${timeAgo(job.publishedAt)}` : "Draft — not yet published"} · {proposals} proposals</p>
            <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
              <div><dt className="text-slate-500">Budget</dt><dd className="font-semibold text-navy">{formatMoney(job.budgetMin, job.currency)}–{formatMoney(job.budgetMax, job.currency)}{job.projectType === "hourly" && "/hr"}</dd></div>
              <div><dt className="text-slate-500">Type</dt><dd className="font-semibold text-navy">{LABELS.projectType[job.projectType]}</dd></div>
              <div><dt className="text-slate-500">Experience</dt><dd className="font-semibold text-navy">{LABELS.experience[job.experienceLevel]}</dd></div>
              <div><dt className="text-slate-500">Duration</dt><dd className="font-semibold text-navy">{LABELS.duration[job.duration]}</dd></div>
              {job.expectedDeliveryDate && <div><dt className="text-slate-500">Deliver by</dt><dd className="font-semibold text-navy">{job.expectedDeliveryDate}</dd></div>}
              <div><dt className="text-slate-500">Freelancers needed</dt><dd className="font-semibold text-navy">{job.freelancersNeeded}</dd></div>
            </dl>
            <h2 className="mt-6 text-lg">Description</h2>
            <div className="mt-2 whitespace-pre-line text-sm leading-relaxed">{job.description}</div>
            <h2 className="mt-6 text-lg">Skills</h2>
            <ul className="mt-2 flex flex-wrap gap-1.5">{skills.map((s) => <li key={s} className="badge bg-brand-light text-brand-dark">{s}</li>)}</ul>
            {attachments.length > 0 && (<>
              <h2 className="mt-6 text-lg">Attachments</h2>
              {user ? <ul className="mt-2 space-y-1 text-sm">{attachments.map((a) => <li key={a.id}><a href={`/api/files/job/${a.id}`} className="text-brand">{a.fileName}</a> ({Math.ceil(a.sizeBytes / 1024)} KB)</li>)}</ul>
                : <p className="mt-2 text-sm">Log in to view attachments.</p>}
            </>)}
          </div>

          {isFreelancer && mine && mine.status !== "withdrawn" && (
            <div className="card space-y-3 p-6">
              <h2 className="text-lg">Your proposal</h2>
              <p className="text-sm">Status: <StatusBadge status={mine.status} label={LABELS.proposalStatus[mine.status]} /> · {formatMoney(mine.bidAmount, mine.currency)} · {mine.deliveryDays} days</p>
              {["submitted", "viewed", "shortlisted", "interviewing"].includes(mine.status) && <WithdrawButton proposalId={mine.id} />}
            </div>
          )}
          {canApply && (
            <section className="card p-6" aria-labelledby="apply-h">
              <h2 id="apply-h" className="mb-4 text-lg">Submit a proposal</h2>
              {!user!.emailVerified ? <Alert kind="warning">Verify your email address before submitting proposals. Check your inbox or resend the link from your dashboard.</Alert>
                : <ProposalForm jobId={job.id} currency={job.currency} questions={job.screeningQuestions} portfolio={portfolio} />}
            </section>
          )}
        </article>

        <aside className="space-y-4">
          <div className="card space-y-3 p-5">
            {!user && <><Link href={`/login?next=/jobs/${job.id}`} className="btn-primary w-full no-underline">Log in to apply</Link>
              <Link href="/register?role=freelancer" className="btn-secondary w-full no-underline">Join as a freelancer</Link></>}
            {isFreelancer && job.status === "open" && <SaveJobButton jobId={job.id} saved={saved} />}
            {isOwner && <Link href={`/dashboard/client/jobs/${job.id}`} className="btn-primary w-full no-underline">Manage this job</Link>}
            {user && !isFreelancer && !isOwner && <p className="text-sm">Only freelancer accounts can submit proposals.</p>}
          </div>
          <div className="card p-5 text-sm">
            <h2 className="text-base">About the client</h2>
            <p className="mt-2 font-semibold text-navy">{client.fullName}</p>
            <p>{[client.city, client.country].filter(Boolean).join(", ") || "Location not shared"}</p>
            <p className="mt-1">{client.emailVerifiedAt ? "✓ Email verified" : "Email not verified"}</p>
            <p className="mt-1">{clientRating.avg ? `★ ${clientRating.avg} from ${clientRating.n} reviews` : "No reviews yet"}</p>
            <p className="mt-1">{clientJobs} jobs posted · {clientHires} hires · Member since {new Date(client.createdAt).getFullYear()}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
