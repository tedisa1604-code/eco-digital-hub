import { getT } from "@/i18n/server";
import { Logo } from "@/components/logo";

export const metadata = { title: "Offline", robots: { index: false } };

/** Shown by the app when a page is opened with no internet connection. */
export default async function Offline() {
  const t = await getT();
  return (
    <main className="grid min-h-screen place-items-center bg-navy px-6 text-center text-white">
      <div className="max-w-sm">
        <div className="flex justify-center"><Logo light /></div>
        <svg viewBox="0 0 64 64" className="mx-auto mt-8 h-16 w-16" aria-hidden>
          <path d="M8 26a34 34 0 0 1 48 0M16 34a22 22 0 0 1 32 0M24 42a10 10 0 0 1 16 0" fill="none" stroke="#5FD3B8" strokeWidth="4" strokeLinecap="round" />
          <circle cx="32" cy="50" r="3.5" fill="#E9B44C" /><path d="M10 10l44 44" stroke="#E9B44C" strokeWidth="4" strokeLinecap="round" />
        </svg>
        <h1 className="mt-6 text-2xl font-bold text-white">{t("pwa.offlineTitle")}</h1>
        <p className="mt-3 text-slate-200">{t("pwa.offlineBody")}</p>
        <a href="/" className="btn-gold mt-8 inline-flex px-6 no-underline">{t("pwa.retry")}</a>
      </div>
    </main>
  );
}
