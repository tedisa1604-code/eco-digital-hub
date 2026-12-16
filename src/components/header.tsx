import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getT } from "@/i18n/server";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { LogoutButton } from "./logout-button";
import { LanguageSelect } from "./language-select";
import { NavLinks } from "./nav-links";
import { getLocale } from "@/i18n/server";

export async function Header() {
  const [user, t] = await Promise.all([getCurrentUser(), getT()]);
  const dash = user ? (user.roles.includes("admin") ? "/admin" : "/dashboard") : null;
  const nav = [
    { href: "/", label: t("nav.home") }, { href: "/freelancers", label: t("nav.findTalent") }, { href: "/jobs", label: t("nav.findWork") },
    { href: "/categories", label: t("nav.categories") }, { href: "/about", label: t("nav.about") }, { href: "/pricing", label: t("nav.pricing") }, { href: "/contact", label: t("nav.contact") },
  ];
  // Oromo menu labels are much longer than the header's 1280px width allows on one line, so Oromo always uses the menu button.
  const long = (await getLocale()) === "om";
  const [show, hide, flex] = long ? ["hidden", "", "hidden"] : ["hidden xl:block", "xl:hidden", "hidden items-center gap-2 xl:flex"];
  return (
    <>
    {process.env.PREVIEW_MODE === "true" && <div className="bg-gold px-4 py-2 text-center text-sm font-medium text-navy">{t("preview.banner")}</div>}
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">{t("common.skipToContent")}</a>
      <div className="container-page flex h-[72px] items-center justify-between gap-2 sm:gap-4">
        <Link href="/" aria-label={t("nav.homeAria")}><Logo /></Link>
        <nav aria-label={t("nav.main")} className={show}>
          <NavLinks nav={nav} />
        </nav>
        <div className={flex}>
          <LanguageSelect compact />
          {user ? (<>
            <Link href={dash!} className="btn-secondary whitespace-nowrap no-underline">{t("common.dashboard")}</Link>
            <LogoutButton />
          </>) : (<>
            <Link href="/login" className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full border-2 border-brand px-5 font-semibold text-navy no-underline hover:bg-brand-light">{t("common.logIn")}</Link>
            <Link href="/register" className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full bg-brand px-5 font-semibold text-white no-underline hover:bg-brand-dark">{t("nav.signUp")}</Link>
          </>)}
        </div>
        <div className={`flex shrink-0 items-center gap-1.5 sm:gap-2 ${hide}`}>
          <LanguageSelect compact />
          <MobileMenu nav={nav} loggedIn={!!user} dashHref={dash} />
        </div>
      </div>
    </header>
    </>
  );
}
