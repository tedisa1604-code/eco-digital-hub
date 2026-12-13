import Link from "next/link";
import { formatMoney, LABELS } from "@/lib/validators";
import { timeAgo } from "@/components/ui";
import { SaveHeart } from "./save-heart";

export type TileJob = {
  id: string; title: string; description: string; projectType: "fixed" | "hourly"; budgetMin: string; budgetMax: string; currency: string;
  experienceLevel: "entry" | "intermediate" | "expert"; duration: string; publishedAt: Date | string | null; skills: string[];
  proposalCount: number; clientCountry: string | null; clientVerified?: boolean; clientRating?: string | null; saved?: boolean; applied?: boolean;
};
const band = (n: number) => (n < 5 ? "Less than 5" : n < 10 ? "5 to 10" : n < 15 ? "10 to 15" : n < 20 ? "15 to 20" : n < 50 ? "20 to 50" : "50+");

/** Job listing tile in the style of a freelance marketplace feed. */
export function JobTile({ job, canSave }: { job: TileJob; canSave: boolean }) {
  const budget = job.projectType === "hourly"
    ? <>Hourly: {formatMoney(job.budgetMin, job.currency)} – {formatMoney(job.budgetMax, job.currency)}</>
    : <>Fixed-price · Est. budget: {formatMoney(job.budgetMax, job.currency)}</>;
  return (
    <article className="group relative border-b border-slate-200 px-5 py-5 transition hover:bg-canvas sm:px-6">
      <p className="text-xs text-slate-500">Posted {timeAgo(job.publishedAt)}</p>
      <div className="mt-1 flex items-start justify-between gap-3">
        <h3 className="text-lg font-semibold leading-snug">
          <Link href={`/jobs/${job.id}`} className="text-navy no-underline after:absolute after:inset-0 group-hover:text-brand group-hover:underline">{job.title}</Link>
        </h3>
        {canSave && <span className="relative z-10"><SaveHeart jobId={job.id} saved={!!job.saved} /></span>}
      </div>
      <p className="mt-1 text-sm text-slate-600">{budget} · {LABELS.experience[job.experienceLevel]} · {LABELS.duration[job.duration as keyof typeof LABELS.duration]}</p>
      <p className="mt-3 line-clamp-3 text-sm text-navy/90">{job.description}</p>
      {job.skills.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{job.skills.slice(0, 6).map((s) => <li key={s} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-navy">{s}</li>)}</ul>}
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
        {job.clientVerified !== undefined && (job.clientVerified
          ? <span className="inline-flex items-center gap-1"><span aria-hidden className="text-brand">✔</span>Client verified</span>
          : <span>Client unverified</span>)}
        {job.clientRating ? <span aria-label={`Client rating ${job.clientRating} out of 5`}><span className="text-gold">★</span> {job.clientRating}</span> : null}
        {job.clientCountry && <span className="inline-flex items-center gap-1"><span aria-hidden>📍</span>{job.clientCountry}</span>}
        <span>Proposals: <strong className="font-semibold text-navy">{band(job.proposalCount)}</strong></span>
        {job.applied && <span className="rounded-full bg-brand-light px-2 py-0.5 font-semibold text-brand-dark">Applied</span>}
      </p>
    </article>
  );
}
