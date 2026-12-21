import Link from "next/link";
import { freelancerQuerySchema, formatMoney } from "@/lib/validators";
import { plainText } from "@/lib/plain-text";
import { getT } from "@/i18n/server";
import { searchFreelancers } from "@/lib/freelancers";
import { activeCategories } from "@/lib/categories";
import { flat, qs, type SP } from "@/lib/params";
import { FreelancerFilters } from "@/components/market/filters";
import { Avatar, Empty, Pagination } from "@/components/ui";
import { EarlyDays } from "@/components/market/early-days";
import { FramedAvatar } from "@/components/market/framed-avatar";
import { TrustBadges } from "@/components/trust-badges";

export async function generateMetadata() { const t = await getT(); return { title: t("seo.talentTitle"), description: t("seo.talentDesc") }; }
export const dynamic = "force-dynamic";

export default async function FreelancersPage({ searchParams }: { searchParams: SP }) {
  const raw = await flat(searchParams);
  const p = freelancerQuerySchema.safeParse(raw);
  const q = p.success ? p.data : freelancerQuerySchema.parse({});
  const [res, categories, t] = await Promise.all([searchFreelancers(q), activeCategories(), getT()]);
  return (
    <div className="container-page py-10">
      <h1 className="text-3xl">{t("talent.title")}</h1>
      <p className="mt-1">{t(res.total === 1 ? "talent.count_one" : "talent.count_other", { n: res.total })}</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[300px_1fr]">
        <aside><FreelancerFilters categories={categories} q={raw} t={t} /></aside>
        <section aria-label={t("talent.results")}>
          {res.items.length ? (
            <ul className="grid gap-4 md:grid-cols-2">
              {res.items.map((f) => (
                <li key={f.id} className="card flex flex-col p-5">
                  <div className="flex items-start gap-3">
                    <FramedAvatar name={f.fullName} url={f.avatarUrl} size={64} frameText={["full_time", "part_time"].includes(f.availability) ? t("talent.openToWork") : null} />
                    <div className="min-w-0">
                      <h2 className="text-base"><Link href={`/freelancers/${f.id}`} className="text-navy hover:text-brand">{f.fullName}</Link>
                        {f.verifiedAt && <span className="badge ms-2 bg-brand-light text-brand-dark">{t("talent.verified")}</span>}</h2>
                      <TrustBadges rep={f.rep} t={t} className="my-1" />
                      <p className="line-clamp-2 text-sm font-medium text-navy">{f.headline || f.title}</p>
                      <p className="text-xs text-slate-500">{[f.city, f.country].filter(Boolean).join(", ")}</p>
                    </div>
                  </div>
                  <p className="mt-3 line-clamp-2 text-sm">{plainText(f.bio)}</p>
                  <ul className="mt-3 flex flex-wrap gap-1.5">{f.skills.slice(0, 5).map((s) => <li key={s} className="badge bg-brand-light text-brand-dark">{s}</li>)}</ul>
                  <p className="mt-auto pt-3 text-sm text-navy">
                    {f.hourlyRate ? <strong>{formatMoney(f.hourlyRate, f.rateCurrency)}{t("common.perHour")}</strong> : t("talent.rateOnRequest")} · {t(`labels.availability.${f.availability}`)}
                    {f.rating && <> · ★ {f.rating}</>} · {t(f.completedJobs === 1 ? "talent.jobsCount_one" : "talent.jobsCount_other", { n: f.completedJobs })}
                  </p>
                </li>
              ))}
            </ul>
          ) : <Empty title={t("talent.noMatchTitle")}>{t("talent.noMatchBody")}</Empty>}
          {res.total < 10 && <div className="mt-6"><EarlyDays t={t} focus="talent" /></div>}
          <Pagination page={res.page} pages={res.pages} href={(pg) => "/freelancers" + qs(raw, { page: pg })} t={t} />
        </section>
      </div>
    </div>
  );
}
