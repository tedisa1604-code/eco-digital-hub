import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { members, agencyStats, agencyPortfolio } from "@/lib/agencies";
import { Avatar } from "@/components/ui";
import { JsonLd } from "@/components/json-ld";
import { getT } from "@/i18n/server";

type Props = { params: Promise<{ id: string }> };
async function load(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [row] = await db.select({ ag: schema.agencies, status: schema.users.status, deletedAt: schema.users.deletedAt })
    .from(schema.agencies).innerJoin(schema.users, eq(schema.users.id, schema.agencies.ownerId)).where(eq(schema.agencies.id, id));
  // Hidden while the owner is suspended or deleted, the same as on the agency list.
  return row && row.status === "active" && !row.deletedAt ? row.ag : null;
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const ag = await load((await params).id);
  return ag ? { title: ag.name, description: ag.tagline ?? ag.description?.slice(0, 160) ?? undefined, alternates: { canonical: `/agencies/${ag.id}` } } : {};
}

/** Public agency profile: who they are, the team (members who chose to be visible), track record and work samples. */
export default async function AgencyProfile({ params }: Props) {
  const ag = await load((await params).id);
  if (!ag) notFound();
  const t = await getT();
  const [team, stats, work] = await Promise.all([members(ag.id), agencyStats(ag.id, ag.ownerId), agencyPortfolio(ag.id)]);
  const shown = team.filter((m) => m.searchVisible !== false);
  const base = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "").replace(/\/$/, "");
  return (
    <div className="container-page max-w-5xl py-12">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Organization", name: ag.name, description: ag.tagline ?? undefined, url: `${base}/agencies/${ag.id}`,
        ...(ag.website ? { sameAs: [ag.website] } : {}), ...(ag.city || ag.country ? { address: { "@type": "PostalAddress", addressLocality: ag.city ?? undefined, addressCountry: ag.country ?? undefined } } : {}) }} />
      <p className="badge bg-brand-light text-brand-dark">{t("agency.badge")}</p>
      <h1 className="mt-3 text-4xl font-bold">{ag.name}</h1>
      {ag.tagline && <p className="mt-2 text-lg">{ag.tagline}</p>}
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
        {ag.verifiedAt ? <span className="font-semibold text-brand">✔ {t("agency.verified")}</span> : <span>{t("agency.notVerified")}</span>}
        {(ag.city || ag.country) && <span>📍 {[ag.city, ag.country].filter(Boolean).join(", ")}</span>}
        <span>{t("agency.statsLine", { n: shown.length, done: stats.completed })}</span>
        {stats.rating && <span>★ {stats.rating} ({stats.reviews})</span>}
        {ag.website && <a href={ag.website} rel="nofollow noopener noreferrer" target="_blank" className="font-semibold text-brand">{t("agency.website")}</a>}
      </p>
      {ag.description && <p className="mt-6 max-w-3xl whitespace-pre-line">{ag.description}</p>}

      <h2 className="mt-10 text-2xl">{t("agency.team")}</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{shown.map((m) => (
        <li key={m.userId} className="card flex items-center gap-3 p-4"><Avatar name={m.name} url={m.avatarUrl} size={44} />
          <div className="min-w-0"><Link href={`/freelancers/${m.userId}`} className="font-semibold text-navy">{m.name}</Link>
            <p className="truncate text-sm">{m.headline || m.title}</p><p className="text-xs text-slate-500">{t(`agency.r_${m.role}`)}</p></div></li>))}</ul>

      {work.length > 0 && <><h2 className="mt-10 text-2xl">{t("agency.work")}</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{work.map((w) => (
          <li key={w.id} className="card p-4"><p className="font-semibold text-navy">{w.title}</p>{w.description && <p className="mt-1 line-clamp-3 text-sm">{w.description}</p>}
            <p className="mt-2 text-xs text-slate-500">{t("agency.by")} <Link href={`/freelancers/${w.freelancerId}`} className="text-brand underline underline-offset-2">{w.name}</Link></p></li>))}</ul></>}
      <p className="mt-10 text-sm">{t("agency.hireNote")}</p>
    </div>
  );
}
