import Link from "next/link";
import { Logo } from "@/components/logo";
import { LanguageSelect } from "@/components/language-select";
import { getT } from "@/i18n/server";
export const metadata = { robots: { index: false, follow: false } };
export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="border-b border-slate-200"><div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6"><Link href="/" aria-label={t("nav.homeAria")}><Logo /></Link><LanguageSelect compact /></div></header>
      <main id="main" className="flex-1">{children}</main>
    </div>
  );
}
