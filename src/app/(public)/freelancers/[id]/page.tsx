import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { getFreelancer } from "@/lib/freelancers";
import { formatMoney, LABELS } from "@/lib/validators";
import { Avatar } from "@/components/ui";
import { InviteForm, ShortlistButton } from "@/components/market/client-actions";
import { MessageButton } from "@/components/dash/contract-actions";

export const dynamic = "force-dynamic";

export default async function FreelancerPage({ params }: { params: Promise<{ id: string }> }) {
  const f = await getFreelancer((await params).id);
  if (!f) notFound();
  const viewer = await getCurrentUser();
  const isClient = !!viewer?.roles.includes("client");
  let shortlisted = false, jobs: { id: string; title: string }[] = [];
  if (isClient) {
    shortlisted = !!(await db.select().from(schema.shortlists).where(and(eq(schema.shortlists.clientId, viewer!.id), eq(schema.shortlists.freelancerId, f.user.id))))[0];
    jobs = await db.select({ id: schema.jobs.id, title: schema.jobs.title }).from(schema.jobs).where(and(eq(schema.jobs.clientId, viewer!.id), eq(schema.jobs.status, "open")));
  }
  const p = f.profile;
  const avg = f.reviews.length ? (f.reviews.reduce((s, r) => s + r.rating, 0) / f.reviews.length).toFixed(1) : null;
  return (
    <div className="container-page py-10">
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <article className="space-y-6">
          <div className="card p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <Avatar name={f.user.fullName} url={f.user.avatarUrl} size={88} />
              <div>
                <h1 className="text-2xl">{f.user.fullName} {p.verifiedAt && <span className="badge ml-1 align-middle bg-brand-light text-brand-dark">✓ Verified</span>}</h1>
                <p className="text-lg text-navy">{p.title}</p>
                <p className="text-sm">{[f.user.city, f.user.country].filter(Boolean).join(", ")} · Member since {new Date(f.user.createdAt).getFullYear()}</p>
              </div>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
              <div><dt className="text-slate-500">Hourly rate</dt><dd className="font-semibold text-navy">{p.hourlyRate ? `${formatMoney(p.hourlyRate, p.rateCurrency)}/hr` : "On request"}</dd></div>
              <div><dt className="text-slate-500">Availability</dt><dd className="font-semibold text-navy">{LABELS.availability[p.availability]}</dd></div>
              <div><dt className="text-slate-500">Jobs completed</dt><dd className="font-semibold text-navy">{f.completed}</dd></div>
              <div><dt className="text-slate-500">Rating</dt><dd className="font-semibold text-navy">{avg ? `★ ${avg} (${f.reviews.length})` : "No reviews yet"}</dd></div>
            </dl>
            {p.bio && <><h2 className="mt-6 text-lg">About</h2><p className="mt-2 whitespace-pre-line text-sm">{p.bio}</p></>}
            <h2 className="mt-6 text-lg">Skills</h2>
            <ul className="mt-2 flex flex-wrap gap-1.5">{f.skills.map((s) => <li key={s}><Link href={`/freelancers?skill=${encodeURIComponent(s)}`} className="badge bg-brand-light text-brand-dark no-underline">{s}</Link></li>)}</ul>
            {p.languages.length > 0 && <><h2 className="mt-6 text-lg">Languages</h2><p className="mt-2 text-sm">{p.languages.join(", ")}</p></>}
            {p.experience && <><h2 className="mt-6 text-lg">Experience</h2><p className="mt-2 whitespace-pre-line text-sm">{p.experience}</p></>}
            {p.education && <><h2 className="mt-6 text-lg">Education</h2><p className="mt-2 whitespace-pre-line text-sm">{p.education}</p></>}
          </div>
          <section className="card p-6" aria-labelledby="pf-h">
            <h2 id="pf-h" className="text-lg">Portfolio</h2>
            {f.portfolio.length ? <ul className="mt-4 grid gap-4 sm:grid-cols-2">{f.portfolio.map((it) => (
              <li key={it.id} className="rounded-lg border border-slate-200 p-4">
                {it.attachments.find((a) => a.mimeType.startsWith("image/")) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/files/portfolio/${it.attachments.find((a) => a.mimeType.startsWith("image/"))!.id}`} alt={`${it.title} preview`} className="mb-3 aspect-video w-full rounded object-cover" />)}
                <h3 className="text-base">{it.title}</h3>
                {it.description && <p className="mt-1 line-clamp-3 text-sm">{it.description}</p>}
                {it.url && /^https?:\/\//.test(it.url) && <a href={it.url} rel="noopener noreferrer nofollow" target="_blank" className="mt-2 inline-block text-sm text-brand">View project ↗</a>}
                {it.attachments.filter((a) => !a.mimeType.startsWith("image/")).map((a) => <a key={a.id} href={`/api/files/portfolio/${a.id}`} className="mt-1 block text-sm text-brand">{a.fileName}</a>)}
              </li>))}</ul> : <p className="mt-2 text-sm">No portfolio items yet.</p>}
          </section>
          <section className="card p-6" aria-labelledby="rv-h">
            <h2 id="rv-h" className="text-lg">Work history and reviews</h2>
            {f.reviews.length ? <ul className="mt-4 divide-y divide-slate-200">{f.reviews.map((r, i) => (
              <li key={i} className="py-3"><p className="font-semibold text-navy">{r.jobTitle}</p><p className="text-gold" aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</p>
                {r.comment && <p className="text-sm">{r.comment}</p>}</li>))}</ul> : <p className="mt-2 text-sm">No completed contracts yet.</p>}
          </section>
        </article>
        <aside className="space-y-4">
          {isClient ? (<>
            <div className="card space-y-3 p-5"><ShortlistButton freelancerId={f.user.id} shortlisted={shortlisted} /><MessageButton freelancerId={f.user.id} label={`Message ${f.user.fullName.split(" ")[0]}`} /></div>
            <div className="card p-5"><h2 className="mb-3 text-base">Invite to a job</h2><InviteForm freelancerId={f.user.id} jobs={jobs} /></div>
          </>) : !viewer ? (
            <div className="card space-y-3 p-5"><p className="text-sm">Want to work with {f.user.fullName.split(" ")[0]}?</p>
              <Link href={`/login?next=/freelancers/${f.user.id}`} className="btn-primary w-full no-underline">Log in to hire</Link></div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
