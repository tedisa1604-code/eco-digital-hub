import Link from "next/link";
import { plainText } from "@/lib/plain-text";
import { formatMoney } from "@/lib/validators";
import { timeAgo } from "@/components/ui";
import type { TFn } from "@/i18n/core";
import { SaveHeart } from "./save-heart";

export type TileJob = {
  id: string; title: string; description: string; projectType: "fixed" | "hourly"; budgetMin: string; budgetMax: string; currency: string;
  experienceLevel: "entry" | "intermediate" | "expert"; duration: string; publishedAt: Date | string | null; skills: string[];
  proposalCount: number; clientCountry: string | null; clientVerified?: boolean; clientRating?: string | null; saved?: boolean; applied?: boolean;
  workArrangement?: string; workCity?: string | null; featured?: boolean;
};
export const bandKey = (n: number) => (n < 5 ? "lt5" : n < 10 ? "5to10" : n < 15 ? "10to15" : n < 20 ? "15to20" : n < 50 ? "20to50" : "50plus");

/** Job listing tile in the style of a freelance marketplace feed. */
export function JobTile({ job, canSave, t }: { job: TileJob; canSave: boolean; t: TFn }) {
  const budget = job.projectType === "hourly"
    ? Number(job.budgetMin) === Number(job.budgetMax) ? `${t("labels.projectType.hourly")} · ${formatMoney(job.budgetMax, job.currency)}${t("common.perHour")}`
    : t("jobs.tileHourly", { min: formatMoney(job.budgetMin, job.currency), max: formatMoney(job.budgetMax, job.currency) })
    : t("jobs.tileFixed", { amount: formatMoney(job.budgetMax, job.currency) });
  return (
    <article className="group relative border-b border-slate-200 px-5 py-5 transition hover:bg-canvas sm:px-6">
      <p className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        {job.featured && <span className="rounded-full bg-gold/25 px-2 py-0.5 font-semibold text-navy">★ {t("jobs.featured")}</span>}
        <span>{t("home.postedAgo", { ago: timeAgo(job.publishedAt, t) })}</span></p>
      <div className="mt-1 flex items-start justify-between gap-3">
        <h3 className="text-lg font-semibold leading-snug">
          <Link href={`/jobs/${job.id}`} className="text-navy no-underline after:absolute after:inset-0 group-hover:text-brand group-hover:underline">{job.title}</Link>
        </h3>
        {canSave && <span className="relative z-10"><SaveHeart jobId={job.id} saved={!!job.saved} /></span>}
      </div>
      <p className="mt-1 text-sm text-slate-600">{budget} · {t(`labels.experience.${job.experienceLevel}`)} · {t(`labels.duration.${job.duration}`)}
        {job.workArrangement && <> · <span className="font-medium text-navy">{t(`labels.work.${job.workArrangement}`)}{job.workArrangement !== "remote" && job.workCity ? ` (${job.workCity})` : ""}</span></>}</p>
      <p className="mt-3 line-clamp-3 text-sm text-navy/90">{plainText(job.description)}</p>
      {job.skills.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{job.skills.slice(0, 6).map((s) => <li key={s} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-navy">{s}</li>)}</ul>}
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
        {job.clientVerified !== undefined && (job.clientVerified
          ? <span className="inline-flex items-center gap-1"><span aria-hidden className="text-brand">✔</span>{t("jobs.clientVerified")}</span>
          : <span>{t("jobs.clientUnverified")}</span>)}
        {job.clientRating ? <span aria-label={t("jobs.clientRating", { r: job.clientRating })}><span className="text-gold">★</span> {job.clientRating}</span> : null}
        {job.clientCountry && <span className="inline-flex items-center gap-1"><span aria-hidden>📍</span>{job.clientCountry}</span>}
        <span>{t("jobs.proposals")} <strong className="font-semibold text-navy">{t(`jobs.band.${bandKey(job.proposalCount)}`)}</strong></span>
        {job.applied && <span className="rounded-full bg-brand-light px-2 py-0.5 font-semibold text-brand-dark">{t("jobs.applied")}</span>}
      </p>
    </article>
  );
}
