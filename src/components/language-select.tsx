"use client";
import { useEffect, useId, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LOCALES, LOCALE_NAMES, LOCALE_SHORT, LOCALE_COOKIE, BETA_LOCALES, isLocale, type Locale } from "@/i18n/config";
import { useT } from "@/i18n/client";

const STORE_KEY = "edh_lang";

async function persist(language: Locale) {
  try { localStorage.setItem(STORE_KEY, language); } catch { /* private mode */ }
  await fetch("/api/me/language", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ language }), credentials: "same-origin" });
}

/** Language dropdown. Saves to the profile (logged in) and the browser (everyone), then re-renders in place without a full reload. */
export function LanguageSelect({ tone = "light", compact = false }: { tone?: "light" | "dark"; compact?: boolean }) {
  const { locale, t } = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const id = useId();

  // Visitors: if the browser remembers a language but the cookie was cleared, restore it once.
  useEffect(() => {
    let stored: string | null = null;
    try { stored = localStorage.getItem(STORE_KEY); } catch { /* ignore */ }
    const hasCookie = document.cookie.split("; ").some((c) => c.startsWith(`${LOCALE_COOKIE}=`));
    if (!hasCookie && isLocale(stored) && stored !== locale) persist(stored).then(() => router.refresh());
    else if (!stored) { try { localStorage.setItem(STORE_KEY, locale); } catch { /* ignore */ } }
  }, [locale, router]);

  return (
    <div className={`relative inline-flex items-center ${pending ? "opacity-60" : ""}`}>
      <label htmlFor={id} className="sr-only">{t("language.label")}</label>
      <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
        className={`pointer-events-none absolute left-2.5 ${tone === "dark" ? "text-white" : "text-navy"}`}>
        <circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18" />
      </svg>
      <select id={id} value={locale} disabled={pending} aria-busy={pending}
        onChange={(e) => { const l = e.target.value as Locale; start(async () => { await persist(l); router.refresh(); }); }}
        className={`h-10 cursor-pointer appearance-none rounded-full border text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand ${compact ? "w-[7.5rem] pl-8 pr-6 sm:w-[8.25rem] sm:pl-9 sm:pr-8" : "w-36 pl-9 pr-8"}
          ${tone === "dark" ? "border-white/30 bg-white/10 text-white [&>option]:text-navy" : "border-slate-300 bg-white text-navy hover:border-slate-400"}`}>
        {LOCALES.map((l) => <option key={l} value={l} lang={l}>{(compact ? LOCALE_SHORT : LOCALE_NAMES)[l]}{!compact && BETA_LOCALES.includes(l) ? " (Beta)" : ""}</option>)}
      </select>
      <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
        className={`pointer-events-none absolute right-3 ${tone === "dark" ? "text-white" : "text-navy"}`}><path d="M6 9l6 6 6-6" /></svg>
    </div>
  );
}
