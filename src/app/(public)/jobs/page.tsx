import { jobQuerySchema } from "@/lib/validators";
import { searchJobs } from "@/lib/jobs";
import { activeCategories } from "@/lib/categories";
import { flat, qs, type SP } from "@/lib/params";
import { JobFilters } from "@/components/market/filters";
import { FilterSheet } from "@/components/market/filter-sheet";
import { Empty, Pagination } from "@/components/ui";
import { JobTile } from "@/components/market/job-tile";
import { getCurrentUser } from "@/lib/auth";
import { getT } from "@/i18n/server";
import { EarlyDays } from "@/components/market/early-days";

export async function generateMetadata() { const t = await getT(); return { title: t("seo.jobsTitle"), description: t("seo.jobsDesc") }; }
export const dynamic = "force-dynamic";

export default async function JobsPage({ searchParams }: { searchParams: SP }) {
  const raw = await flat(searchParams);
  const parsed = jobQuerySchema.safeParse(raw);
  const q = parsed.success ? parsed.data : jobQuerySchema.parse({});
  const [res, categories, viewer, t] = await Promise.all([searchJobs(q), activeCategories(), getCurrentUser(), getT()]);
  const canSave = !!viewer?.roles.includes("freelancer");
  return (
    <div className="container-page py-10">
      <h1 className="text-3xl">{t("jobs.title")}</h1>
      <p className="mt-1">{t(res.total === 1 ? "jobs.count_one" : "jobs.count_other", { n: res.total })}{q.q && <> {t("jobs.matching", { q: q.q })}</>}</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[300px_1fr]">
        <aside className={canSave ? "hidden lg:block" : undefined}><JobFilters categories={categories} q={raw} t={t} /></aside>
        {canSave && <FilterSheet><JobFilters categories={categories} q={raw} t={t} idp="sheet" /></FilterSheet>}
        <section aria-labelledby="job-results-h">
          <h2 id="job-results-h" className="sr-only">{t("jobs.results")}</h2>
          {res.items.length ? (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              {res.items.map((j) => <JobTile key={j.id} job={j} canSave={canSave} t={t} />)}
            </div>
          ) : <Empty title={t("jobs.noMatchTitle")}>{t("jobs.noMatchBody")}</Empty>}
          <Pagination page={res.page} pages={res.pages} href={(p) => "/jobs" + qs(raw, { page: p })} t={t} />
          {res.total < 10 && <div className="mt-6"><EarlyDays t={t} focus="jobs" /></div>}
        </section>
      </div>
    </div>
  );
}
