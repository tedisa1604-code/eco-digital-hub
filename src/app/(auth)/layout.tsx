import Link from "next/link";
import { Logo } from "@/components/logo";
import { LanguageSelect } from "@/components/language-select";
import { getT } from "@/i18n/server";

/** Distraction-free layout for sign-up, log-in and password screens. */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="border-b border-slate-200">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" aria-label={t("nav.homeAria")}><Logo /></Link>
          <LanguageSelect compact />
        </div>
      </header>
      <main id="main" className="flex-1">{children}</main>
      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} {t("brand.name")} · <Link href="/legal/terms" className="hover:underline">{t("auth.terms")}</Link> · <Link href="/legal/privacy" className="hover:underline">{t("auth.privacy")}</Link>
      </footer>
    </div>
  );
}
