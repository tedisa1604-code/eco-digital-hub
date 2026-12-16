import Link from "next/link";
import { notFound } from "next/navigation";
import { getT, getLocale } from "@/i18n/server";
import { formatDate } from "@/i18n/dates";
import { LEGAL_SLUGS, LEGAL_UPDATED, isLegalSlug, legalBlocks, legalEnglish, legalSummary, legalTitle } from "@/lib/legal";

type P = { params: Promise<{ slug: string }> };
export function generateStaticParams() { return LEGAL_SLUGS.map((slug) => ({ slug })); }
export async function generateMetadata({ params }: P) {
  const { slug } = await params; if (!isLegalSlug(slug)) return {};
  return { title: legalTitle(slug, await getLocale()) };
}

export default async function LegalPage({ params }: P) {
  const { slug } = await params; if (!isLegalSlug(slug)) notFound();
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const en = legalEnglish(slug), sum = legalSummary(slug, locale);
  return (<div className="container-page max-w-3xl py-12">
    <nav aria-label={t("legal.indexTitle")} className="mb-4 text-sm"><Link href="/legal" className="text-brand underline underline-offset-2"><span aria-hidden className="inline-block rtl:rotate-180">←</span> {t("legal.indexTitle")}</Link></nav>
    <h1 className="text-3xl">{sum?.title ?? en.title}</h1>
    <p className="mt-2 text-sm text-slate-500">{t("legal.updated", { date: formatDate(LEGAL_UPDATED, locale) })}</p>
    <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{t("legal.draftNotice")}</p>
    {!sum && locale !== "en" && <p className="mt-4 rounded-lg bg-brand-light p-4 text-sm text-navy">{t("legal.englishOnly")}</p>}
    {sum && <section className="card mt-6 space-y-3 p-6" aria-labelledby="sum-h">
      <h2 id="sum-h" className="text-xl">{t("legal.summaryTitle")}</h2>
      <ul className="list-disc space-y-2 ps-5">{sum.points.map((p, i) => <li key={i}>{p}</li>)}</ul>
      <p className="text-sm">{t("legal.summaryNotice")} <a href="#full-text" className="font-semibold text-brand">{t("legal.readEnglish")}</a></p>
    </section>}
    <article id="full-text" lang="en" className="legal mt-8 space-y-4 font-[Poppins,sans-serif] leading-relaxed">
      {sum && <h2 className="text-2xl">{en.title} (English)</h2>}
      {legalBlocks(en.body).map((b, i) => b.k === "h" ? <h2 key={i} id={b.id} className="pt-4 text-xl">{b.text}</h2>
        : b.k === "p" ? <p key={i}>{b.text}</p> : <ul key={i} className="list-disc space-y-1.5 ps-5">{b.items.map((x, j) => <li key={j}>{x}</li>)}</ul>)}
    </article>
  </div>);
}
