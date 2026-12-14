import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getT } from "@/i18n/server";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { LogoutButton } from "./logout-button";
import { LanguageSelect } from "./language-select";

export async function Header() {
  const [user, t] = await Promise.all([getCurrentUser(), getT()]);
  const dash = user ? (user.roles.includes("admin") ? "/admin" : "/dashboard") : null;
  const nav = [
    { href: "/", label: t("nav.home") }, { href: "/freelancers", label: t("nav.findTalent") }, { href: "/jobs", label: t("nav.findWork") },
    { href: "/categories", label: t("nav.categories") }, { href: "/how-it-works", label: t("nav.howItWorks") }, { href: "/pricing", label: t("nav.pricing") }, { href: "/about", label: t("nav.aboutUs") },
  ];
  return (
    <>
    {process.env.PREVIEW_MODE === "true" && <div className="bg-gold px-4 py-2 text-center text-sm font-medium text-navy">{t("preview.banner")}</div>}
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">{t("common.skipToContent")}</a>
      <div className="container-page flex h-16 items-center justify-between gap-2 sm:gap-4">
        <Link href="/" aria-label={t("nav.homeAria")}><Logo /></Link>
        <nav aria-label={t("nav.main")} className="hidden xl:block">
          <ul className="flex items-center gap-1">
            {nav.slice(1).map((n) => (
              <li key={n.href}><Link href={n.href} className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-navy no-underline hover:bg-brand-light">{n.label}</Link></li>
            ))}
          </ul>
        </nav>
        <div className="hidden items-center gap-2 xl:flex">
          <LanguageSelect compact />
          {user ? (<>
            <Link href={dash!} className="btn-secondary whitespace-nowrap no-underline">{t("common.dashboard")}</Link>
            <LogoutButton />
          </>) : (<>
            <Link href="/login" className="btn-secondary whitespace-nowrap no-underline">{t("common.logIn")}</Link>
            <Link href="/register" className="btn-primary whitespace-nowrap no-underline">{t("nav.join")}</Link>
          </>)}
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 xl:hidden">
          <LanguageSelect compact />
          <MobileMenu nav={nav} loggedIn={!!user} dashHref={dash} />
        </div>
      </div>
    </header>
    </>
  );
}
