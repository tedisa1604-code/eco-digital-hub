"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useT } from "@/i18n/client";
import { LogoutButton } from "./logout-button";

export function MobileMenu({ nav, loggedIn, dashHref }: { nav: { href: string; label: string }[]; loggedIn: boolean; dashHref: string | null }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div>
      <button type="button" className="btn-secondary px-3" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(!open)}>
        <span className="sr-only">{open ? t("common.closeMenu") : t("common.openMenu")}</span>
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      {open && (
        <nav id="mobile-nav" aria-label={t("nav.mobile")} className="absolute inset-x-0 top-16 border-b border-slate-200 bg-white shadow-lg">
          <ul className="container-page flex flex-col py-3">
            {nav.map((n) => <li key={n.href}><Link href={n.href} className="block rounded-md px-3 py-3 font-medium text-navy no-underline hover:bg-brand-light">{n.label}</Link></li>)}
            <li className="mt-2 flex flex-col gap-2 border-t border-slate-200 pt-3">
              {loggedIn ? (<><Link href={dashHref!} className="btn-primary no-underline">{t("common.dashboard")}</Link><LogoutButton /></>)
                : (<><Link href="/login" className="btn-secondary no-underline">{t("common.logIn")}</Link><Link href="/register" className="btn-primary no-underline">{t("nav.join")}</Link></>)}
            </li>
          </ul>
        </nav>
      )}
    </div>
  );
}
