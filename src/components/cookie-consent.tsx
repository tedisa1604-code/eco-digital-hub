"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { REF_CODE, type Consent } from "@/lib/consent";
import { useT } from "@/i18n/client";

const OPEN = "edh:cookie-settings";

/** Cookie message for people who haven't chosen yet. It never blocks the page, and both choices are equally easy. */
export function CookieConsent({ chosen }: { chosen: boolean }) {
  const { t } = useT();
  const [open, setOpen] = useState(!chosen);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLElement>(null);
  const ref = useRef<string | undefined>(undefined);
  useEffect(() => {
    // Kept in memory only: an invite code is stored in a cookie once the visitor accepts.
    const code = new URLSearchParams(location.search).get("ref");
    if (code && REF_CODE.test(code)) ref.current = code;
    const show = () => { setOpen(true); requestAnimationFrame(() => box.current?.focus()); };
    window.addEventListener(OPEN, show);
    return () => window.removeEventListener(OPEN, show);
  }, []);
  if (!open) return null;
  const choose = async (choice: Consent) => {
    setBusy(true); setFailed(false);
    try { await api("/api/consent", { body: { choice, ref: ref.current } }); setOpen(false); }
    catch { setFailed(true); } finally { setBusy(false); }
  };
  const btn = "min-h-[46px] flex-1 rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-60 sm:flex-none";
  return (
    <section ref={box} tabIndex={-1} aria-labelledby="cookie-h"
      className="edh-consent fixed inset-x-0 bottom-0 z-[60] max-h-[70dvh] overflow-y-auto border-t-4 border-gold bg-navy text-slate-100 shadow-2xl outline-none">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 lg:flex-row lg:items-center lg:gap-8">
        <div className="min-w-0 flex-1">
          <h2 id="cookie-h" className="text-base font-semibold text-white">{t("consent.title")}</h2>
          <p className="mt-1 text-sm">{t("consent.body")}{" "}
            <Link href="/legal/cookies" className="font-semibold text-white underline">{t("footer.cookies")}</Link>{" · "}
            <Link href="/legal/privacy" className="font-semibold text-white underline">{t("footer.privacy")}</Link></p>
          {failed && <p role="alert" className="mt-1 text-sm font-semibold text-gold">{t("common.failed")}</p>}
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <button type="button" disabled={busy} onClick={() => choose("essential")} className={`${btn} bg-[#fff] text-[#102A43]`}>{t("consent.essential")}</button>
          <button type="button" disabled={busy} onClick={() => choose("all")} className={`${btn} bg-brand text-white`}>{t("consent.accept")}</button>
        </div>
      </div>
    </section>
  );
}

/** Footer link that opens the cookie message again so a choice can be changed. */
export function CookieSettingsLink({ className }: { className?: string }) {
  const { t } = useT();
  return <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN))}>{t("consent.settings")}</button>;
}
