import Link from "next/link";
import { getT, getLocale } from "@/i18n/server";
import { LEGAL_SLUGS, legalTitle } from "@/lib/legal";

export async function generateMetadata() { const t = await getT(); return { title: t("legal.indexTitle"), description: t("legal.indexIntro") }; }
export default async function LegalIndex() {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  return (<div className="container-page max-w-3xl py-12">
    <h1 className="text-3xl">{t("legal.indexTitle")}</h1>
    <p className="mt-3">{t("legal.indexIntro")}</p>
    <ul className="card mt-6 divide-y divide-slate-100">{LEGAL_SLUGS.map((s) => <li key={s}><Link href={`/legal/${s}`} className="flex items-center justify-between p-4 font-semibold text-navy no-underline hover:bg-canvas">{legalTitle(s, locale)}<span aria-hidden className="text-brand rtl:rotate-180">→</span></Link></li>)}</ul>
  </div>);
}
