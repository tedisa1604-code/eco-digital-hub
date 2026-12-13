import Link from "next/link";
import { freelancerQuerySchema, formatMoney, LABELS } from "@/lib/validators";
import { searchFreelancers } from "@/lib/freelancers";
import { activeCategories } from "@/lib/categories";
import { flat, qs, type SP } from "@/lib/params";
import { FreelancerFilters } from "@/components/market/filters";
import { Avatar, Empty, Pagination } from "@/components/ui";

export const metadata = { title: "Find Talent" };
export const dynamic = "force-dynamic";

export default async function FreelancersPage({ searchParams }: { searchParams: SP }) {
  const raw = await flat(searchParams);
  const p = freelancerQuerySchema.safeParse(raw);
  const q = p.success ? p.data : freelancerQuerySchema.parse({});
  const [res, categories] = await Promise.all([searchFreelancers(q), activeCategories()]);
  return (
    <div className="container-page py-10">
      <h1 className="text-3xl">Find talent</h1>
      <p className="mt-1">{res.total} {res.total === 1 ? "freelancer" : "freelancers"}</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[300px_1fr]">
        <aside><FreelancerFilters categories={categories} q={raw} /></aside>
        <section aria-label="Freelancer results">
          {res.items.length ? (
            <ul className="grid gap-4 md:grid-cols-2">
              {res.items.map((f) => (
                <li key={f.id} className="card flex flex-col p-5">
                  <div className="flex items-start gap-3">
                    <Avatar name={f.fullName} url={f.avatarUrl} size={52} />
                    <div className="min-w-0">
                      <h2 className="text-base"><Link href={`/freelancers/${f.id}`} className="text-navy hover:text-brand">{f.fullName}</Link>
                        {f.verifiedAt && <span className="badge ml-2 bg-brand-light text-brand-dark">✓ Verified</span>}</h2>
                      <p className="text-sm">{f.title}</p>
                      <p className="text-xs text-slate-500">{[f.city, f.country].filter(Boolean).join(", ")}</p>
                    </div>
                  </div>
                  <p className="mt-3 line-clamp-2 text-sm">{f.bio}</p>
                  <ul className="mt-3 flex flex-wrap gap-1.5">{f.skills.slice(0, 5).map((s) => <li key={s} className="badge bg-brand-light text-brand-dark">{s}</li>)}</ul>
                  <p className="mt-auto pt-3 text-sm text-navy">
                    {f.hourlyRate ? <strong>{formatMoney(f.hourlyRate, f.rateCurrency)}/hr</strong> : "Rate on request"} · {LABELS.availability[f.availability]}
                    {f.rating && <> · ★ {f.rating}</>} · {f.completedJobs} jobs
                  </p>
                </li>
              ))}
            </ul>
          ) : <Empty title="No freelancers match these filters">Try a broader search.</Empty>}
          <Pagination page={res.page} pages={res.pages} href={(pg) => "/freelancers" + qs(raw, { page: pg })} />
        </section>
      </div>
    </div>
  );
}
