import { jobQuerySchema } from "@/lib/validators";
import { searchJobs } from "@/lib/jobs";
import { activeCategories } from "@/lib/categories";
import { flat, qs, type SP } from "@/lib/params";
import { JobFilters } from "@/components/market/filters";
import { Empty, Pagination } from "@/components/ui";
import { JobTile } from "@/components/market/job-tile";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Find Work" };
export const dynamic = "force-dynamic";

export default async function JobsPage({ searchParams }: { searchParams: SP }) {
  const raw = await flat(searchParams);
  const parsed = jobQuerySchema.safeParse(raw);
  const q = parsed.success ? parsed.data : jobQuerySchema.parse({});
  const [res, categories, viewer] = await Promise.all([searchJobs(q), activeCategories(), getCurrentUser()]);
  const canSave = !!viewer?.roles.includes("freelancer");
  return (
    <div className="container-page py-10">
      <h1 className="text-3xl">Find work</h1>
      <p className="mt-1">{res.total} open {res.total === 1 ? "job" : "jobs"}{q.q && <> matching “{q.q}”</>}</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[300px_1fr]">
        <aside><JobFilters categories={categories} q={raw} /></aside>
        <section aria-label="Job results">
          {res.items.length ? (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              {res.items.map((j) => <JobTile key={j.id} job={j} canSave={canSave} />)}
            </div>
          ) : <Empty title="No jobs match these filters">Try removing a filter or searching for a broader term.</Empty>}
          <Pagination page={res.page} pages={res.pages} href={(p) => "/jobs" + qs(raw, { page: p })} />
        </section>
      </div>
    </div>
  );
}
