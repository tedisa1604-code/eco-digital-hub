import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { myAgency } from "@/lib/agencies";
import { getJob, applicationsClosed } from "@/lib/jobs";
import { plainText } from "@/lib/plain-text";
import { formatBudget, formatMoney } from "@/lib/validators";
import { getT, getLocale } from "@/i18n/server";
import { Alert, timeAgo } from "@/components/ui";
import { SubmitProposal } from "@/components/market/proposal-form";
import { catName } from "@/i18n/categories";

export const dynamic = "force-dynamic";
export async function generateMetadata() { return { title: (await getT())("apply.metaTitle") }; }

export default async function Apply({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const user = await getCurrentUser();
  const mineAgency = user ? await myAgency(user.id) : null;
  const agencyName = mineAgency?.role === "owner" ? mineAgency.agency.name : null;
  if (!user) redirect(`/login?next=/jobs/${id}/apply`);
  if (!user.roles.includes("freelancer")) redirect(`/jobs/${id}`);
  const t = await getT(); const locale = await getLocale();
  const d = await getJob(id, user);
  if (!d) notFound();
  const { job } = d;
  const [[mine], [profile], portfolio, [fee]] = await Promise.all([
    db.select().from(schema.proposals).where(and(eq(schema.proposals.jobId, job.id), eq(schema.proposals.freelancerId, user.id))),
    db.select().from(schema.freelancerProfiles).where(eq(schema.freelancerProfiles.userId, user.id)),
    db.select({ id: schema.portfolios.id, title: schema.portfolios.title }).from(schema.portfolios).where(eq(schema.portfolios.freelancerId, user.id)),
    db.select({ percent: schema.platformFees.percent }).from(schema.platformFees).where(and(eq(schema.platformFees.appliesTo, "freelancer"), eq(schema.platformFees.isActive, true))).limit(1),
  ]);
  const blocked = job.status !== "open" || job.removedByAdmin || applicationsClosed(job.applicationDeadline) ? t("apply.blockedClosed") : mine && mine.status !== "withdrawn" ? t("apply.blockedAlready")
    : !user.emailVerified ? t("apply.blockedVerify") : !profile?.title ? t("apply.blockedProfile") : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-semibold">{t("apply.title")}</h1>
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white" aria-labelledby="jd-h">
        <h2 id="jd-h" className="border-b border-slate-200 px-6 py-5 text-xl">{t("apply.jobDetails")}</h2>
        <div className="grid gap-6 px-6 py-5 md:grid-cols-[1fr_220px]">
          <div>
            <p className="font-semibold text-navy">{job.title}</p>
            <p className="mt-1 flex flex-wrap gap-2 text-sm"><span className="rounded-full bg-slate-100 px-3 py-0.5">{catName(d.category.name, locale)}</span><span className="text-slate-500">{t("home.postedAgo", { ago: timeAgo(job.publishedAt, t) })}</span></p>
            <p className="mt-3 line-clamp-6 whitespace-pre-line text-sm">{plainText(job.description)}</p>
            <Link href={`/jobs/${job.id}`} className="mt-2 inline-block text-sm font-semibold text-brand">{t("apply.viewJob")}</Link>
          </div>
          <ul className="space-y-3 border-slate-200 text-sm md:border-s md:ps-6">
            <li><span className="block font-semibold text-navy">{t(`labels.experience.${job.experienceLevel}`)}</span><span className="text-slate-500">{t("apply.experienceLevel")}</span></li>
            <li><span className="block font-semibold text-navy">{job.projectType === "hourly" ? `${formatBudget(job.budgetMin, job.budgetMax, job.currency)}${t("common.perHour")}` : formatMoney(job.budgetMax, job.currency)}</span>
              <span className="text-slate-500">{job.projectType === "hourly" ? t("apply.hourlyRange") : t("apply.fixedPrice")}</span></li>
            <li><span className="block font-semibold text-navy">{t(`labels.duration.${job.duration}`)}</span><span className="text-slate-500">{t("apply.projectLength")}</span></li>
          </ul>
        </div>
      </section>
      <div className="mt-6">
        {blocked ? <Alert kind="warning">{blocked} {!profile?.title && <Link href="/onboarding/freelancer" className="font-semibold underline">{t("apply.completeProfile")}</Link>}</Alert>
          : <SubmitProposal jobId={job.id} currency={job.currency} hourly={job.projectType === "hourly"} feePercent={Number(fee?.percent ?? 0)}
              questions={job.screeningQuestions} portfolio={portfolio} agencyName={agencyName}
              suggested={job.projectType === "hourly" ? (profile?.rateCurrency === job.currency && profile?.hourlyRate ? profile.hourlyRate : job.budgetMax) : job.budgetMax} />}
      </div>
    </div>
  );
}
