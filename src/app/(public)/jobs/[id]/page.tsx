import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { recordView, viewSeries } from "@/lib/views";
import { ViewStats } from "@/components/market/view-stats";
import { ReportButton } from "@/components/safety/report";
import { getJob, applicationsClosed } from "@/lib/jobs";
import { plainText } from "@/lib/plain-text";
import { formatBudget, formatMoney } from "@/lib/validators";
import { getT, getLocale } from "@/i18n/server";
import { formatDate, formatYear } from "@/i18n/dates";
import { Alert, StatusBadge, timeAgo } from "@/components/ui";
import { SaveJobButton, WithdrawButton } from "@/components/market/job-actions";
import { catName } from "@/i18n/categories";
import { ShareButtons } from "@/components/market/share";
import { JsonLd } from "@/components/json-ld";

export const dynamic = "force-dynamic";

/** Search-result title and snippet for one job. Closed, draft and removed jobs are kept out of search engines. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { robots: { index: false } };
  const [row] = await db.select({ title: schema.jobs.title, description: schema.jobs.description, status: schema.jobs.status,
    removed: schema.jobs.removedByAdmin, deadline: schema.jobs.applicationDeadline, cat: schema.categories.name })
    .from(schema.jobs).innerJoin(schema.categories, eq(schema.categories.id, schema.jobs.categoryId)).where(eq(schema.jobs.id, id));
  if (!row || row.status === "draft" || row.removed) return { robots: { index: false } };
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const title = t("seo.jobTitle", { title: row.title, cat: catName(row.cat, locale) });
  const plain = plainText(row.description).replace(/\s+/g, " ").trim();
  const description = plain.length > 155 ? `${plain.slice(0, 152).replace(/\s+\S*$/, "")}…` : plain;
  const open = row.status === "open" && !applicationsClosed(row.deadline);
  return { title, description, robots: open ? undefined : { index: false, follow: true },
    openGraph: { title, description, type: "article" }, twitter: { card: "summary", title, description } };
}

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const [user, t, locale] = await Promise.all([getCurrentUser(), getT(), getLocale()]);
  const data = await getJob((await params).id, user);
  if (!data) notFound();
  const { job, category, client, attachments, skills, proposals, clientJobs, isOwner, clientRating, clientHires, clientPaymentVerified } = data;
  const isFreelancer = !!user?.roles.includes("freelancer");
  if (job.status === "open") await recordView("job", job.id, job.clientId, user?.id ?? null);
  const views = isOwner ? await viewSeries("job", job.id, 30) : null;
  let mine: typeof schema.proposals.$inferSelect | undefined, saved = false;
  if (isFreelancer) {
    [mine] = await db.select().from(schema.proposals).where(and(eq(schema.proposals.jobId, job.id), eq(schema.proposals.freelancerId, user!.id)));
    saved = !!(await db.select().from(schema.savedJobs).where(and(eq(schema.savedJobs.jobId, job.id), eq(schema.savedJobs.userId, user!.id))))[0];
  }
  const appsClosed = applicationsClosed(job.applicationDeadline);
  const canApply = isFreelancer && job.status === "open" && !appsClosed && (!mine || mine.status === "withdrawn");
  const perHr = job.projectType === "hourly" ? t("common.perHour") : "";

  // Google Jobs: only open jobs still taking applications, with facts exactly as shown on this page.
  const base = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "").replace(/\/$/, "");
  const ld = job.status === "open" && !job.removedByAdmin && !appsClosed ? {
    "@context": "https://schema.org", "@type": "JobPosting", title: job.title, description: plainText(job.description),
    datePosted: new Date(job.publishedAt ?? job.createdAt).toISOString(), ...(job.applicationDeadline ? { validThrough: `${job.applicationDeadline}T23:59:59+03:00` } : {}),
    employmentType: "CONTRACTOR",
    // Remote jobs are telecommute; on-site and hybrid name where the work happens.
    ...(job.workArrangement === "remote"
      ? { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "Country", name: client.country || "Ethiopia" } }
      : { jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: job.workCity, addressCountry: job.workCountry } },
          ...(job.workArrangement === "hybrid" ? { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "Country", name: job.workCountry } } : {}) }),
    hiringOrganization: { "@type": "Organization", name: client.fullName, sameAs: base || undefined },
    directApply: true, url: `${base}/jobs/${job.id}`, industry: category.name, skills: skills.join(", ") || undefined,
    ...(job.projectType === "hourly" && job.budgetMin ? { baseSalary: { "@type": "MonetaryAmount", currency: job.currency,
      value: { "@type": "QuantitativeValue", minValue: Number(job.budgetMin), maxValue: Number(job.budgetMax ?? job.budgetMin), unitText: "HOUR" } } } : {}),
  } : null;

  return (
    <div className="container-page py-10">
      {ld && <JsonLd data={ld} />}
      <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: t("job.findWork"), item: `${base}/jobs` },
        { "@type": "ListItem", position: 2, name: catName(category.name, locale), item: `${base}/categories/${category.slug}` },
        { "@type": "ListItem", position: 3, name: job.title, item: `${base}/jobs/${job.id}` },
      ] }} />
      <nav aria-label={t("common.breadcrumb")} className="text-sm"><Link href="/jobs" className="text-brand underline underline-offset-2">{t("job.findWork")}</Link> / <Link href={`/categories/${category.slug}`} className="text-brand underline underline-offset-2">{catName(category.name, locale)}</Link></nav>
      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_320px]">
        <article className="min-w-0 space-y-6">
          <div className="card p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h1 className="text-2xl md:text-3xl">{job.title}</h1>
              {job.status === "open" && <div className="mt-3"><ShareButtons base={base} path={`/jobs/${job.id}`} text={t("share.jobText", { title: job.title })} /></div>}
              {user && !isOwner && <div className="mt-2"><ReportButton targetType="job" targetId={job.id} /></div>}
              {job.status !== "open" && <StatusBadge status={job.status} label={t(`labels.jobStatus.${job.status}`)} />}
            </div>
            {job.removedByAdmin && <div className="mt-3"><Alert kind="warning">{t("job.removedByAdmin")}</Alert></div>}
            <p className="mt-2 text-sm text-slate-500">{job.publishedAt ? t("job.posted", { ago: timeAgo(job.publishedAt, t) }) : t("job.draftNotPublished")} · {t(proposals === 1 ? "job.proposals_one" : "job.proposals_other", { n: proposals })}</p>
            <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
              <div><dt className="text-slate-500">{t("job.budget")}</dt><dd className="font-semibold text-navy">{formatBudget(job.budgetMin, job.budgetMax, job.currency)}{perHr}</dd></div>
              <div><dt className="text-slate-500">{t("job.type")}</dt><dd className="font-semibold text-navy">{t(`labels.projectType.${job.projectType}`)}</dd></div>
              <div><dt className="text-slate-500">{t("job.experience")}</dt><dd className="font-semibold text-navy">{t(`labels.experience.${job.experienceLevel}`)}</dd></div>
              <div><dt className="text-slate-500">{t("job.duration")}</dt><dd className="font-semibold text-navy">{t(`labels.duration.${job.duration}`)}</dd></div>
              <div><dt className="text-slate-500">{t("job.workWhere")}</dt><dd className="font-semibold text-navy">{t(`labels.work.${job.workArrangement}`)}{job.workArrangement !== "remote" && job.workCity ? ` · ${job.workCity}, ${job.workCountry}` : ""}</dd></div>
              {job.applicationDeadline && <div><dt className="text-slate-500">{t("job.applyBy")}</dt><dd className="font-semibold text-navy">{formatDate(job.applicationDeadline, locale)}{appsClosed && <span className="badge ms-2 bg-red-100 text-red-800">{t("job.applicationsClosed")}</span>}</dd></div>}
              {job.expectedDeliveryDate && <div><dt className="text-slate-500">{t("job.deliverBy")}</dt><dd className="font-semibold text-navy">{formatDate(job.expectedDeliveryDate, locale)}</dd></div>}
              <div><dt className="text-slate-500">{t("job.freelancersNeeded")}</dt><dd className="font-semibold text-navy">{job.freelancersNeeded}</dd></div>
            </dl>
            <h2 className="mt-6 text-lg">{t("job.description")}</h2>
            <div className="mt-2 whitespace-pre-line text-sm leading-relaxed">{plainText(job.description)}</div>
            <h2 className="mt-6 text-lg">{t("job.skills")}</h2>
            <ul className="mt-2 flex flex-wrap gap-1.5">{skills.map((s) => <li key={s} className="badge bg-brand-light text-brand-dark">{s}</li>)}</ul>
            {attachments.length > 0 && (<>
              <h2 className="mt-6 text-lg">{t("job.attachments")}</h2>
              {user ? <ul className="mt-2 space-y-1 text-sm">{attachments.map((a) => <li key={a.id}><a href={`/api/files/job/${a.id}`} className="text-brand underline underline-offset-2">{a.fileName}</a> ({Math.ceil(a.sizeBytes / 1024)} KB)</li>)}</ul>
                : <p className="mt-2 text-sm">{t("job.loginForAttachments")}</p>}
            </>)}
          </div>
          {isFreelancer && mine && mine.status !== "withdrawn" && (
            <div className="card space-y-3 p-6">
              <h2 className="text-lg">{t("job.yourProposal")}</h2>
              <p className="text-sm">{t("job.status")} <StatusBadge status={mine.status} label={t(`labels.proposalStatus.${mine.status}`)} /> · {formatMoney(mine.bidAmount, mine.currency)} · {t("job.days", { n: mine.deliveryDays })}</p>
              {["submitted", "viewed", "shortlisted", "interviewing"].includes(mine.status) && <WithdrawButton proposalId={mine.id} />}
            </div>
          )}
        </article>
        <aside className="space-y-4">
          <div className="card space-y-3 p-5">
            {!user && <><Link href={`/login?next=/jobs/${job.id}`} className="btn-primary w-full no-underline">{t("job.loginToApply")}</Link>
              <Link href="/register?role=freelancer" className="btn-secondary w-full no-underline">{t("job.joinAsFreelancer")}</Link></>}
            {canApply && <Link href={`/jobs/${job.id}/apply`} className="btn-primary w-full no-underline">{t("job.applyNow")}</Link>}
            {isFreelancer && job.status === "open" && <SaveJobButton jobId={job.id} saved={saved} />}
            {isOwner && <Link href={`/dashboard/client/jobs/${job.id}`} className="btn-primary w-full no-underline">{t("job.manageJob")}</Link>}
            {views && <ViewStats label={t("views.jobTitle")} data={views} t={t} />}
            {user && !isFreelancer && !isOwner && <p className="text-sm">{t("job.onlyFreelancers")}</p>}
          </div>
          <div className="card p-5 text-sm">
            <h2 className="text-base">{t("job.aboutClient")}</h2>
            <p className="mt-2 font-semibold text-navy">{client.fullName}</p>
            <p>{[client.city, client.country].filter(Boolean).join(", ") || t("job.locationHidden")}</p>
            <p className="mt-1">{clientPaymentVerified ? <span className="font-semibold text-brand">✔ {t("badges.paymentVerified")}</span> : t("badges.paymentNotVerified")}</p>
            <p className="mt-1">{client.emailVerifiedAt ? t("job.emailVerified") : t("job.emailNotVerified")}</p>
            <a href="/trust" className="mt-1 inline-block text-xs font-semibold text-brand">{t("badges.whatMean")}</a>
            <p className="mt-1">{clientRating.avg ? t("job.clientRating", { r: clientRating.avg, n: clientRating.n }) : t("job.noReviews")}</p>
            <p className="mt-1">{t("job.clientStats", { jobs: clientJobs, hires: clientHires, year: formatYear(client.createdAt, locale) })}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
