import Link from "next/link";
import { jobQuerySchema, formatMoney, LABELS } from "@/lib/validators";
import { searchJobs } from "@/lib/jobs";
import { activeCategories } from "@/lib/categories";
import { flat, qs, type SP } from "@/lib/params";
import { JobFilters } from "@/components/market/filters";
import { Empty, Pagination, timeAgo } from "@/components/ui";

export const metadata = { title: "Find Work" };
export const dynamic = "force-dynamic";

export default async function JobsPage({ searchParams }: { searchParams: SP }) {
  const raw = await flat(searchParams);
  const parsed = jobQuerySchema.safeParse(raw);
  const q = parsed.success ? parsed.data : jobQuerySchema.parse({});
  const [res, categories] = await Promise.all([searchJobs(q), activeCategories()]);
  return (
    <div className="container-page py-10">
      <h1 className="text-3xl">Find work</h1>
      <p className="mt-1">{res.total} open {res.total === 1 ? "job" : "jobs"}{q.q && <> matching “{q.q}”</>}</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[300px_1fr]">
        <aside><JobFilters categories={categories} q={raw} /></aside>
        <section aria-label="Job results">
          {res.items.length ? (
            <ul className="space-y-4">
              {res.items.map((j) => (
                <li key={j.id} className="card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="text-lg"><Link href={`/jobs/${j.id}`} className="text-navy hover:text-brand">{j.title}</Link></h2>
                    <span className="text-sm font-semibold text-navy">{formatMoney(j.budgetMin, j.currency)}–{formatMoney(j.budgetMax, j.currency)}{j.projectType === "hourly" && "/hr"}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {LABELS.projectType[j.projectType]} · {LABELS.experience[j.experienceLevel]} · {LABELS.duration[j.duration]} · Posted {timeAgo(j.publishedAt)}
                  </p>
                  <p className="mt-3 line-clamp-3 text-sm">{j.description}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {j.skills.slice(0, 6).map((s) => <span key={s} className="badge bg-brand-light text-brand-dark">{s}</span>)}
                  </div>
                  <p className="mt-3 text-xs text-slate-500">{j.categoryName}{j.clientCountry && ` · Client in ${j.clientCountry}`} · {j.proposalCount} proposals</p>
                </li>
              ))}
            </ul>
          ) : <Empty title="No jobs match these filters">Try removing a filter or searching for a broader term.</Empty>}
          <Pagination page={res.page} pages={res.pages} href={(p) => "/jobs" + qs(raw, { page: p })} />
        </section>
      </div>
    </div>
  );
}
