import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { recordView } from "@/lib/views";
import { myAgency } from "@/lib/agencies";
import { getFreelancer } from "@/lib/freelancers";
import { plainText } from "@/lib/plain-text";
import { formatMoney } from "@/lib/validators";
import { getT, getLocale } from "@/i18n/server";
import { formatDate, formatYear } from "@/i18n/dates";
import { Avatar } from "@/components/ui";
import { InviteForm, ShortlistButton } from "@/components/market/client-actions";
import { ReportButton } from "@/components/safety/report";
import { MessageButton } from "@/components/dash/contract-actions";
import { ShareButtons } from "@/components/market/share";
import { PortfolioMedia } from "@/components/market/portfolio-media";
import { FramedAvatar } from "@/components/market/framed-avatar";
import { JsonLd } from "@/components/json-ld";
import { TrustBadges } from "@/components/trust-badges";
import { servicesOf } from "@/lib/services";
import { ServiceCard } from "@/components/market/service-card";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const d = await getFreelancer((await params).id).catch(() => null);
  if (!d) return { robots: { index: false } };
  const desc = (d.profile.title ?? "") + (d.profile.bio ? ` — ${plainText(d.profile.bio).slice(0, 150)}` : "");
  return {
    title: `${d.user.fullName}${d.profile.title ? ` · ${d.profile.title}` : ""}`, description: desc,
    // Only profiles whose owner allows it are indexed by search engines.
    robots: d.profile.searchVisible ? undefined : { index: false, follow: false },
    openGraph: { title: d.user.fullName, description: desc, type: "profile" },
  };
}

export default async function FreelancerPage({ params }: { params: Promise<{ id: string }> }) {
  const f = await getFreelancer((await params).id);
  if (!f) notFound();
  const [viewer, t, locale] = await Promise.all([getCurrentUser(), getT(), getLocale()]);
  const [memberOf, services] = await Promise.all([myAgency(f.user.id), servicesOf(f.user.id)]);
  if (f.profile?.searchVisible !== false) await recordView("freelancer", f.user.id, f.user.id, viewer?.id ?? null);
  const isClient = !!viewer?.roles.includes("client");
  let shortlisted = false, jobs: { id: string; title: string }[] = [];
  if (isClient) {
    shortlisted = !!(await db.select().from(schema.shortlists).where(and(eq(schema.shortlists.clientId, viewer!.id), eq(schema.shortlists.freelancerId, f.user.id))))[0];
    jobs = await db.select({ id: schema.jobs.id, title: schema.jobs.title }).from(schema.jobs).where(and(eq(schema.jobs.clientId, viewer!.id), eq(schema.jobs.status, "open")));
  }
  const p = f.profile;
  const avg = f.reviews.length ? (f.reviews.reduce((s, r) => s + r.rating, 0) / f.reviews.length).toFixed(1) : null;
  const site = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "").replace(/\/$/, "");
  return (
    <div className="container-page py-10">
      {p.searchVisible && <JsonLd data={{ "@context": "https://schema.org", "@type": "ProfilePage", url: `${site}/freelancers/${f.user.id}`,
        mainEntity: { "@type": "Person", name: f.user.fullName, jobTitle: p.title ?? undefined, description: p.headline || undefined,
          address: f.user.country ? { "@type": "PostalAddress", addressCountry: f.user.country, addressLocality: f.user.city ?? undefined } : undefined,
          knowsAbout: f.skills?.length ? f.skills : undefined } }} />}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <article className="space-y-6">
          <div className="card p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <FramedAvatar name={f.user.fullName} url={f.user.avatarUrl} size={112} frameText={["full_time", "part_time"].includes(p.availability) ? t("talent.openToWork") : null} />
              <div className="min-w-0">
                <h1 className="text-2xl">{f.user.fullName} {p.verifiedAt && <span className="badge ms-1 align-middle bg-brand-light text-brand-dark">{t("talent.verified")}</span>}</h1>
                <TrustBadges rep={f.rep} t={t} showJss={false} className="mt-1" />
                <p className="mt-1 text-lg font-medium leading-snug text-navy">{p.headline || p.title}</p>
                {p.headline && <p className="text-sm text-slate-600">{p.title}</p>}
                {memberOf && <p className="mt-1 text-sm">{t(memberOf.role === "owner" ? "agency.ownerOf" : "agency.memberOf")} <Link href={`/agencies/${memberOf.agency.id}`} className="font-semibold text-brand">{memberOf.agency.name}</Link>{memberOf.agency.verifiedAt && <span className="ms-1 text-brand">✔</span>}</p>}
                <p className="text-sm">{[f.user.city, f.user.country].filter(Boolean).join(", ")} · {t("talent.memberSince", { year: formatYear(f.user.createdAt, locale) })}</p>
                <div className="mt-3"><ShareButtons base={site} path={`/freelancers/${f.user.id}`} text={t("share.profileText", { name: f.user.fullName })} /></div>
                {viewer && viewer.id !== f.user.id && <div className="mt-2"><ReportButton targetType="user" targetId={f.user.id} /></div>}
              </div>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3 lg:grid-cols-5">
              <div><dt className="text-slate-500">{t("talent.hourlyRate")}</dt><dd className="font-semibold text-navy">{p.hourlyRate ? `${formatMoney(p.hourlyRate, p.rateCurrency)}${t("common.perHour")}` : t("talent.rateOnRequest")}</dd></div>
              <div><dt className="text-slate-500">{t("talent.availability")}</dt><dd className="font-semibold text-navy">{t(`labels.availability.${p.availability}`)}</dd></div>
              <div><dt className="text-slate-500">{t("talent.jobsCompleted")}</dt><dd className="font-semibold text-navy">{f.completed}</dd></div>
              <div><dt className="text-slate-500">{t("talent.rating")}</dt><dd className="font-semibold text-navy">{avg ? `★ ${avg} (${f.reviews.length})` : t("talent.noReviewsYet")}</dd></div>
              <div><dt className="text-slate-500">{t("trustBadges.jssLabel")}</dt><dd className="font-semibold text-navy">{f.rep?.jss != null ? `${f.rep.jss}%` : <span className="font-normal text-slate-600">{t("trustBadges.jssNotYet")}</span>}</dd></div>
            </dl>
            {p.bio && <><h2 className="mt-6 text-lg">{t("talent.about")}</h2><p className="mt-2 whitespace-pre-line text-sm">{plainText(p.bio)}</p></>}
            <h2 className="mt-6 text-lg">{t("job.skills")}</h2>
            <ul className="mt-2 flex flex-wrap gap-1.5">{f.skills.map((s) => <li key={s}><Link href={`/freelancers?skill=${encodeURIComponent(s)}`} className="badge bg-brand-light text-brand-dark no-underline">{s}</Link></li>)}</ul>
            {p.serviceDescription && <><h2 className="mt-6 text-lg">{t("talent.services")}</h2><p className="mt-2 whitespace-pre-line text-sm">{plainText(p.serviceDescription)}</p></>}
            {(p.yearsExperience != null || p.workArrangement || p.employmentStatus) && <ul className="mt-6 flex flex-wrap gap-2 text-sm">
              {p.yearsExperience != null && <li className="badge bg-brand-light text-navy">{t("talent.yearsExp", { n: p.yearsExperience })}</li>}
              {p.workArrangement && <li className="badge bg-brand-light text-navy">{t(`labels.arrangement.${p.workArrangement}`)}</li>}
              {p.employmentStatus && <li className="badge bg-brand-light text-navy">{t(`labels.employment.${p.employmentStatus}`)}</li>}
            </ul>}
            {p.languages.length > 0 && <><h2 className="mt-6 text-lg">{t("talent.languages")}</h2><p className="mt-2 text-sm">{p.languages.join(", ")}</p></>}
            {p.experience && <><h2 className="mt-6 text-lg">{t("talent.experience")}</h2><p className="mt-2 whitespace-pre-line text-sm">{plainText(p.experience)}</p></>}
            {p.education && <><h2 className="mt-6 text-lg">{t("talent.education")}</h2><p className="mt-2 whitespace-pre-line text-sm">{plainText(p.education)}</p></>}
            {p.certifications && <><h2 className="mt-6 text-lg">{t("talent.certifications")}</h2><p className="mt-2 whitespace-pre-line text-sm">{plainText(p.certifications)}</p></>}
            {(p.portfolioUrl || p.linkedinUrl || p.otherLinks.length > 0) && <><h2 className="mt-6 text-lg">{t("talent.links")}</h2>
              <ul className="mt-2 space-y-1 text-sm">{[p.portfolioUrl, p.linkedinUrl, ...p.otherLinks].filter((x): x is string => !!x && /^https:\/\//.test(x)).map((l) => (
                <li key={l}><a href={l} target="_blank" rel="noopener noreferrer nofollow ugc" className="break-all text-brand">{l.replace(/^https:\/\/(www\.)?/, "")} ↗</a></li>))}</ul></>}
          </div>
          {services.length > 0 && <section aria-labelledby="sv-h"><h2 id="sv-h" className="mb-3 text-lg">{t("services.title")}</h2>
            <ul className="grid gap-4 sm:grid-cols-2">{services.map((s) => <li key={s.id}><ServiceCard s={s} t={t} /></li>)}</ul></section>}
          <section className="card p-6" aria-labelledby="pf-h">
            <h2 id="pf-h" className="text-lg">{t("talent.portfolio")}</h2>
            {f.portfolio.length ? <ul className="mt-4 grid gap-4 sm:grid-cols-2">{f.portfolio.map((it) => (
              <li key={it.id} className="rounded-lg border border-slate-200 p-4">
                {/* Pictures, video and audio play right here; documents are listed below. */}
                {it.attachments.filter((a) => /^(image|video|audio)\//.test(a.mimeType)).length > 0 && <div className="mb-3 space-y-3">
                  {it.attachments.filter((a) => /^(image|video|audio)\//.test(a.mimeType)).map((a) => <PortfolioMedia key={a.id} id={a.id} mimeType={a.mimeType} fileName={a.fileName} alt={t("talent.previewAlt", { title: it.title })} />)}</div>}
                <h3 className="text-base">{it.title}</h3>
                {it.description && <p className="mt-1 line-clamp-3 text-sm">{it.description}</p>}
                {it.url && /^https?:\/\//.test(it.url) && <a href={it.url} rel="noopener noreferrer nofollow" target="_blank" className="mt-2 inline-block text-sm text-brand">{t("talent.viewProject")}</a>}
                {it.attachments.filter((a) => !/^(image|video|audio)\//.test(a.mimeType)).map((a) => <a key={a.id} href={`/api/files/portfolio/${a.id}`} className="mt-1 block text-sm text-brand">{a.fileName}</a>)}
              </li>))}</ul> : <p className="mt-2 text-sm">{t("talent.noPortfolio")}</p>}
          </section>
          <section className="card p-6" aria-labelledby="rv-h">
            <h2 id="rv-h" className="text-lg">{t("talent.historyTitle")}</h2>
            {f.ratings && <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">{([["professionalism", f.ratings.professionalism], ["communication", f.ratings.communication], ["quality", f.ratings.quality], ["onTime", f.ratings.onTime]] as const).map(([k, v]) => (
              <div key={k}><dt className="text-slate-600">{t(`reviewsPage.${k}`)}</dt><dd className="flex items-center gap-2"><span className="h-2 flex-1 rounded-full bg-slate-100"><span className="block h-2 rounded-full bg-brand" style={{ width: `${(v / 5) * 100}%` }} /></span><span className="font-semibold text-navy">{v.toFixed(1)}</span></dd></div>))}</dl>}
            {f.reviews.length ? <ul className="mt-4 divide-y divide-slate-200">{f.reviews.map((r, i) => (
              <li key={i} className="py-3"><p className="font-semibold text-navy">{r.jobTitle}</p><p className="text-gold" aria-label={t("home.starsLabel", { n: r.rating })}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</p>
                {r.comment && <p className="text-sm">{r.comment}</p>}
                {r.reply && <p className="mt-2 border-s-2 border-brand-light ps-3 text-sm text-slate-700"><span className="font-semibold text-navy">{t("reviewsPage.replyFrom", { name: f.user.fullName.split(" ")[0] })}</span> {r.reply}</p>}</li>))}</ul> : <p className="mt-2 text-sm">{t("talent.noHistory")}</p>}
          </section>
        </article>
        <aside className="space-y-4">
          {isClient ? (<>
            <div className="card space-y-3 p-5"><ShortlistButton freelancerId={f.user.id} shortlisted={shortlisted} /><MessageButton freelancerId={f.user.id} label={t("talent.message", { name: f.user.fullName.split(" ")[0] })} /></div>
            <div className="card p-5"><h2 className="mb-3 text-base">{t("talent.inviteTitle")}</h2><InviteForm freelancerId={f.user.id} jobs={jobs} /></div>
          </>) : !viewer ? (
            <div className="card space-y-3 p-5"><p className="text-sm">{t("talent.wantToWork", { name: f.user.fullName.split(" ")[0] })}</p>
              <Link href={`/login?next=/freelancers/${f.user.id}`} className="btn-primary w-full no-underline">{t("talent.loginToHire")}</Link></div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
