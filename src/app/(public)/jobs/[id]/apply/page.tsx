import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { getJob } from "@/lib/jobs";
import { formatMoney, LABELS } from "@/lib/validators";
import { Alert, timeAgo } from "@/components/ui";
import { SubmitProposal } from "@/components/market/proposal-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Submit a proposal" };

export default async function Apply({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/jobs/${id}/apply`);
  if (!user.roles.includes("freelancer")) redirect(`/jobs/${id}`);
  const d = await getJob(id, user);
  if (!d) notFound();
  const { job } = d;
  const [[mine], [profile], portfolio, [fee]] = await Promise.all([
    db.select().from(schema.proposals).where(and(eq(schema.proposals.jobId, job.id), eq(schema.proposals.freelancerId, user.id))),
    db.select().from(schema.freelancerProfiles).where(eq(schema.freelancerProfiles.userId, user.id)),
    db.select({ id: schema.portfolios.id, title: schema.portfolios.title }).from(schema.portfolios).where(eq(schema.portfolios.freelancerId, user.id)),
    db.select({ percent: schema.platformFees.percent }).from(schema.platformFees).where(and(eq(schema.platformFees.appliesTo, "freelancer"), eq(schema.platformFees.isActive, true))).limit(1),
  ]);
  const blocked = job.status !== "open" || job.removedByAdmin ? "This job isn’t accepting proposals." : mine && mine.status !== "withdrawn" ? "You’ve already sent a proposal for this job."
    : !user.emailVerified ? "Verify your email address before sending proposals." : !profile?.title ? "Add a professional title to your profile before sending proposals." : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-semibold">Submit a proposal</h1>
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white" aria-labelledby="jd-h">
        <h2 id="jd-h" className="border-b border-slate-200 px-6 py-5 text-xl">Job details</h2>
        <div className="grid gap-6 px-6 py-5 md:grid-cols-[1fr_220px]">
          <div>
            <p className="font-semibold text-navy">{job.title}</p>
            <p className="mt-1 flex flex-wrap gap-2 text-sm"><span className="rounded-full bg-slate-100 px-3 py-0.5">{d.category.name}</span><span className="text-slate-500">Posted {timeAgo(job.publishedAt)}</span></p>
            <p className="mt-3 line-clamp-6 whitespace-pre-line text-sm">{job.description}</p>
            <Link href={`/jobs/${job.id}`} className="mt-2 inline-block text-sm font-semibold text-brand">View job posting</Link>
          </div>
          <ul className="space-y-3 border-slate-200 text-sm md:border-l md:pl-6">
            <li><span className="block font-semibold text-navy">{LABELS.experience[job.experienceLevel]}</span><span className="text-slate-500">Experience level</span></li>
            <li><span className="block font-semibold text-navy">{job.projectType === "hourly" ? `${formatMoney(job.budgetMin, job.currency)}–${formatMoney(job.budgetMax, job.currency)}/hr` : formatMoney(job.budgetMax, job.currency)}</span>
              <span className="text-slate-500">{job.projectType === "hourly" ? "Hourly range" : "Fixed price"}</span></li>
            <li><span className="block font-semibold text-navy">{LABELS.duration[job.duration]}</span><span className="text-slate-500">Project length</span></li>
          </ul>
        </div>
      </section>
      <div className="mt-6">
        {blocked ? <Alert kind="warning">{blocked} {blocked.includes("profile") && <Link href="/onboarding/freelancer" className="font-semibold underline">Complete your profile</Link>}</Alert>
          : <SubmitProposal jobId={job.id} currency={job.currency} hourly={job.projectType === "hourly"} feePercent={Number(fee?.percent ?? 0)}
              questions={job.screeningQuestions} portfolio={portfolio}
              suggested={job.projectType === "hourly" ? (profile?.rateCurrency === job.currency && profile?.hourlyRate ? profile.hourlyRate : job.budgetMax) : job.budgetMax} />}
      </div>
    </div>
  );
}
