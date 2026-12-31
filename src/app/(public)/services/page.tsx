import Link from "next/link";
import { serviceQuerySchema } from "@/lib/validators";
import { searchServices } from "@/lib/services";
import { activeCategories } from "@/lib/categories";
import { flat, qs, type SP } from "@/lib/params";
import { getCurrentUser } from "@/lib/auth";
import { Empty, Pagination } from "@/components/ui";
import { ServiceCard } from "@/components/market/service-card";
import { getT } from "@/i18n/server";

export async function generateMetadata() { const t = await getT(); return { title: t("services.metaTitle"), description: t("services.metaDesc") }; }
export const dynamic = "force-dynamic";

export default async function ServicesPage({ searchParams }: { searchParams: SP }) {
  const raw = await flat(searchParams);
  const parsed = serviceQuerySchema.safeParse(raw);
  const q = parsed.success ? parsed.data : serviceQuerySchema.parse({});
  const [res, categories, viewer, t] = await Promise.all([searchServices(q), activeCategories(), getCurrentUser(), getT()]);
  const offer = !viewer ? "/register?role=freelancer" : viewer.roles.includes("freelancer") ? "/dashboard/freelancer/services" : null;
  return (
    <div className="container-page py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-3xl">{t("services.title")}</h1><p className="mt-1 max-w-2xl">{t("services.lead")}</p></div>
        {offer && res.total > 0 && <Link href={offer} className="btn-secondary no-underline">{t("services.offerYours")}</Link>}
      </div>
      <form action="/services" className="card mt-6 grid gap-3 p-4 sm:grid-cols-[1fr_220px_200px_auto] sm:items-end" aria-label={t("services.filterLabel")}>
        <div><label htmlFor="sv-q" className="label">{t("common.search")}</label><input id="sv-q" name="q" type="search" defaultValue={q.q} maxLength={200} className="input" placeholder={t("services.searchPlaceholder")} /></div>
        <div><label htmlFor="sv-cat" className="label">{t("jobs.category")}</label><select id="sv-cat" name="category" defaultValue={q.category ?? ""} className="input"><option value="">{t("jobs.allCategories")}</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div><label htmlFor="sv-sort" className="label">{t("services.sort")}</label><select id="sv-sort" name="sort" defaultValue={q.sort} className="input">
          <option value="newest">{t("talent.sortNewest")}</option><option value="price_low">{t("services.priceLow")}</option><option value="price_high">{t("services.priceHigh")}</option></select></div>
        <button className="btn-primary">{t("common.search")}</button>
      </form>
      <section className="mt-6" aria-label={t("services.title")}>
        {res.items.length ? <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{res.items.map((s) => <li key={s.id}><ServiceCard s={s} t={t} /></li>)}</ul>
          : <Empty title={t("services.noneTitle")}>{t("services.noneBody")}{offer && <> <Link href={offer} className="font-semibold text-brand">{t("services.offerYours")}</Link></>}</Empty>}
        <Pagination page={res.page} pages={res.pages} href={(p) => "/services" + qs(raw, { page: p })} t={t} />
      </section>
    </div>
  );
}
