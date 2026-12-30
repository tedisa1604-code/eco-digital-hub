"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/client";
import { Avatar } from "@/components/ui";
import { useT } from "@/i18n/client";
import { LanguageSelect } from "@/components/language-select";
import { AvailabilitySwitch } from "./availability-switch";

export type MenuGroup = { label: string; items: { href: string; label: string; hint?: string }[] };

function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", onDown); document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open, close]);
  return ref;
}

function Dropdown({ group, active }: { group: MenuGroup; active: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useOutside(open, () => setOpen(false));
  const id = `menu-${group.label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}
        className={`flex h-16 items-center gap-1 border-b-2 px-3 text-[15px] font-medium ${active ? "border-brand text-navy" : "border-transparent text-navy hover:text-brand"}`}>
        {group.label}
        <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className={`transition ${open ? "rotate-180" : ""}`}><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && (
        <ul id={id} className="absolute start-0 top-full z-50 mt-1 w-72 rounded-xl border border-slate-200 bg-white py-2 shadow-lg">
          {group.items.map((it) => (
            <li key={it.href}><Link href={it.href} onClick={() => setOpen(false)} className="block px-4 py-2.5 no-underline hover:bg-canvas">
              <span className="block text-sm font-medium text-navy">{it.label}</span>
              {it.hint && <span className="block text-xs text-slate-500">{it.hint}</span>}
            </Link></li>))}
        </ul>)}
    </div>
  );
}

function IconLink({ href, label, count, children }: { href: string; label: string; count: number; children: ReactNode }) {
  const { t } = useT();
  return (
    <Link href={href} className="relative hidden h-10 w-10 items-center justify-center rounded-full text-navy hover:bg-canvas lg:flex">
      <span className="sr-only">{label}{count ? ` (${t("dashNav.unreadCount", { n: count })})` : ""}</span>
      {children}
      {count > 0 && <span aria-hidden className="absolute end-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{count > 99 ? "99+" : count}</span>}
    </Link>
  );
}

function AccountMenu({ name, avatar, roleLabel, links }: { name: string; avatar: string | null; roleLabel: string; links: { href: string; label: string }[] }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const ref = useOutside(open, () => setOpen(false));
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={open} aria-controls="account-menu" onClick={() => setOpen(!open)} className="flex items-center rounded-full p-0.5 hover:ring-2 hover:ring-slate-200">
        <span className="sr-only">{t("dashNav.accountMenu")}</span><Avatar name={name} url={avatar} size={34} />
      </button>
      {open && (
        <div id="account-menu" className="absolute end-0 top-full z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white py-2 shadow-lg">
          <div className="flex flex-col items-center gap-1 border-b border-slate-200 px-4 pb-4 pt-2 text-center">
            <Avatar name={name} url={avatar} size={56} /><p className="font-semibold text-navy">{name}</p><p className="text-xs">{roleLabel}</p>
          </div>
          <ul className="py-1">{links.map((l) => <li key={l.href}><Link href={l.href} onClick={() => setOpen(false)} className="block px-4 py-2 text-sm text-navy no-underline hover:bg-canvas">{l.label}</Link></li>)}</ul>
          <div className="border-t border-slate-200 px-4 pt-2">
            <button type="button" className="w-full py-2 text-start text-sm text-navy hover:text-brand"
              onClick={async () => { await api("/api/auth/logout", { method: "POST" }).catch(() => {}); location.href = "/"; }}>{t("common.logOut")}</button>
          </div>
        </div>)}
    </div>
  );
}

export function TopNav({ groups, extra, user, roleLabel, accountLinks, unreadMessages, unreadNotifications, homeHref, availability }: {
  groups: MenuGroup[]; extra: { href: string; label: string }[]; user: { fullName: string; avatarUrl: string | null };
  roleLabel: string; accountLinks: { href: string; label: string }[]; unreadMessages: number; unreadNotifications: number; homeHref: string; availability?: string | null;
}) {
  const { t } = useT();
  const path = usePathname();
  const [mobile, setMobile] = useState(false);
  useEffect(() => setMobile(false), [path]);
  const groupActive = (g: MenuGroup) => g.items.some((i) => path === i.href || path.startsWith(i.href + "/"));
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">{t("common.skipToContent")}</a>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:px-6">
        <button type="button" className="me-1 flex h-10 w-10 items-center justify-center rounded-full hover:bg-canvas lg:hidden" aria-expanded={mobile} aria-controls="mobile-dash-nav" onClick={() => setMobile(!mobile)}>
          <span className="sr-only">{mobile ? t("common.closeMenu") : t("common.openMenu")}</span>
          <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">{mobile ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>
        </button>
        <Link href={homeHref} aria-label={t("nav.homeAria")} className="me-4 shrink-0">
          <span className="inline-flex items-center gap-2">
            <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden><rect width="32" height="32" rx="8" fill="#087C69" /><path d="M9 21c0-7 5-11 14-12-1 8-5 13-12 13" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" /><path d="M9 23l7-7" stroke="#E9B44C" strokeWidth="2.2" strokeLinecap="round" /></svg>
            <span className="hidden whitespace-nowrap text-lg font-bold tracking-tight text-navy [overflow-wrap:normal] sm:inline">Eco<span className="text-brand">Digital</span>Hub</span>
          </span>
        </Link>
        <nav aria-label={t("nav.main")} className="hidden items-center lg:flex">
          {groups.map((g) => <Dropdown key={g.label} group={g} active={groupActive(g)} />)}
          {extra.map((e) => (
            <Link key={e.href} href={e.href} className={`flex h-16 items-center border-b-2 px-3 text-[15px] font-medium no-underline ${path.startsWith(e.href) ? "border-brand text-navy" : "border-transparent text-navy hover:text-brand"}`}>{e.label}</Link>))}
        </nav>
        <div className="ms-auto flex min-w-0 items-center gap-1">
          {availability && <span className="me-2 min-w-0 lg:hidden"><AvailabilitySwitch value={availability} /></span>}
          <span className="me-1 hidden sm:inline-flex"><LanguageSelect compact /></span>
          <IconLink href="/dashboard/messages" label={t("dashNav.messages")} count={unreadMessages}>
            <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" /></svg>
          </IconLink>
          <IconLink href="/dashboard/notifications" label={t("dashNav.notifications")} count={unreadNotifications}>
            <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0" /></svg>
          </IconLink>
          <span className="ms-1 shrink-0"><AccountMenu name={user.fullName} avatar={user.avatarUrl} roleLabel={roleLabel} links={accountLinks} /></span>
        </div>
      </div>
      {mobile && (
        <nav id="mobile-dash-nav" aria-label={t("nav.mobile")} className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-slate-200 bg-white lg:hidden">
          <div className="mx-auto max-w-7xl px-4 py-3">
            <div className="pb-3 sm:hidden"><LanguageSelect /></div>
            {groups.map((g) => (
              <div key={g.label} className="border-b border-slate-100 py-2">
                <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{g.label}</p>
                <ul>{g.items.map((i) => <li key={i.href}><Link href={i.href} className="block rounded-lg px-2 py-2.5 font-medium text-navy no-underline hover:bg-canvas">{i.label}</Link></li>)}</ul>
              </div>))}
            <ul className="py-2">{[...extra, ...accountLinks].map((i) => <li key={i.href}><Link href={i.href} className="block rounded-lg px-2 py-2.5 font-medium text-navy no-underline hover:bg-canvas">{i.label}</Link></li>)}</ul>
          </div>
        </nav>)}
    </header>
  );
}
