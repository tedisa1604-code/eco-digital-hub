"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import type { NavItem } from "./shell";
import { useT } from "@/i18n/client";

export function SideNav({ items, header, footer, languageSelect }: { items: NavItem[]; header: ReactNode; footer: ReactNode; languageSelect?: ReactNode }) {
  const { t } = useT();
  const path = usePathname(); const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  // Highlight only the most specific matching item (so /jobs/new doesn't also light up /jobs).
  const best = items.map((i) => i.href).filter((h) => h === path || (h.split("/").length > 3 && path.startsWith(h + "/")))
    .sort((a, b) => b.length - a.length)[0];
  const active = (href: string) => href === best;
  const list = (
    <nav aria-label={t("common.dashboard")}>
      <ul className="space-y-0.5 p-3">{items.map((n) => (
        <li key={n.href}><Link href={n.href} aria-current={active(n.href) ? "page" : undefined}
          className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium no-underline ${active(n.href) ? "bg-brand text-white" : "text-navy hover:bg-brand-light"}`}>
          {n.label}{!!n.badge && <span className={`badge ${active(n.href) ? "bg-white text-brand" : "bg-gold text-navy"}`}>{n.badge}<span className="sr-only"> {t("common.unread")}</span></span>}
        </Link></li>))}</ul>
    </nav>
  );
  return (<>
    <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
      {header}
      <button type="button" className="btn-secondary min-h-[40px] px-3" aria-expanded={open} aria-controls="dash-nav" onClick={() => setOpen(!open)}>{open ? t("common.close") : t("common.menu")}</button>
    </div>
    {open && <div id="dash-nav" className="border-b border-slate-200 bg-white lg:hidden"><div className="px-4 pt-3">{languageSelect}</div>{list}{footer}</div>}
    <aside className="sticky top-0 hidden h-screen flex-col border-e border-slate-200 bg-white lg:flex">
      <div className="flex h-16 items-center px-5">{header}</div>
      <div className="px-4 pb-2">{languageSelect}</div>
      <div className="flex-1 overflow-y-auto">{list}</div>
      {footer}
    </aside>
  </>);
}
