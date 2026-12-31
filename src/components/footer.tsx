import Link from "next/link";
import { getT } from "@/i18n/server";
import { Logo } from "./logo";
import { LanguageSelect } from "./language-select";
import { CookieSettingsLink } from "./cookie-consent";
export async function Footer() {
  const t = await getT();
  const cols = [
    { h: t("footer.forClients"), l: [[t("footer.findTalent"), "/freelancers"], [t("services.title"), "/services"], [t("footer.postJob"), "/dashboard/client/jobs/new"], [t("footer.pricing"), "/pricing"], [t("footer.howItWorks"), "/how-it-works"]] },
    { h: t("footer.forFreelancers"), l: [[t("footer.findWork"), "/jobs"], [t("footer.getApp"), "/app"], [t("footer.trust"), "/trust"], [t("footer.agencies"), "/agencies"], [t("footer.createProfile"), "/register?role=freelancer"], [t("footer.categories"), "/categories"]] },
    { h: t("footer.company"), l: [[t("footer.aboutUs"), "/about"], [t("footer.contact"), "/contact"], [t("footer.terms"), "/legal/terms"], [t("footer.privacy"), "/legal/privacy"], [t("footer.cookies"), "/legal/cookies"], [t("footer.legal"), "/legal"]] },
  ];
  return (
    <footer className="mt-16 bg-navy text-slate-300">
      <div className="container-page grid gap-10 py-12 md:grid-cols-4">
        <div><Logo light /><p className="mt-3 text-sm">{t("brand.tagline")}</p><p className="mt-3 text-sm"><a href="mailto:support@ecodigitalhub.com" dir="ltr" className="text-slate-300 underline-offset-2 hover:text-white">support@ecodigitalhub.com</a></p><div className="mt-4"><LanguageSelect tone="dark" /></div></div>
        {cols.map((c) => (
          <div key={c.h}><h2 className="text-sm font-semibold text-white">{c.h}</h2>
            <ul className="mt-3 space-y-2 text-sm">{c.l.map(([txt, h]) => <li key={h}><Link href={h} className="text-slate-300 no-underline hover:text-white">{txt}</Link></li>)}</ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs">© {new Date().getFullYear()} {t("brand.name")}. {t("footer.rights")} · <CookieSettingsLink className="py-2 underline underline-offset-2 hover:text-white" /></div>
    </footer>
  );
}
