"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/i18n/client";

export type AppTab = { href: string; label: string; icon: "home" | "proposals" | "contracts" | "messages" | "alerts"; count?: number; match?: string[] };
const ICONS: Record<AppTab["icon"], string> = {
  home: "M4 11l8-7 8 7v9h-6v-6h-4v6H4z",
  proposals: "M6 3h8l5 5v13H6zM14 3v5h5M9 13h6M9 17h6",
  contracts: "M3 8h18v12H3zM9 8V4h6v4M3 13h18",
  messages: "M4 5h16v12H9l-5 4zM8 9h8M8 13h5",
  alerts: "M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0",
};

/** Bottom tab bar for signed-in people on phones and tablets. Large screens keep the top menu. */
export function AppTabs({ tabs }: { tabs: AppTab[] }) {
  const { t } = useT();
  const path = usePathname();
  const on = (x: AppTab) => [x.href, ...(x.match ?? [])].some((h) => path === h || path.startsWith(h + "/"));
  // The most specific tab wins: /dashboard/freelancer/proposals is Proposals, not Jobs.
  const current = tabs.filter(on).sort((a, b) => b.href.length - a.href.length)[0];
  return (
    <nav aria-label={t("nav.mobile")} className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {tabs.map((x) => {
          const active = x === current;
          return (
            <li key={x.href} className="min-w-0">
              <Link href={x.href} aria-current={active ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 px-0.5 no-underline ${active ? "font-semibold text-brand" : "text-slate-600"}`}>
                <span className="relative">
                  <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.3 : 1.8} strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[x.icon]} /></svg>
                  {!!x.count && <span aria-hidden className="absolute -end-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{x.count > 99 ? "99+" : x.count}</span>}
                </span>
                <span className="block w-full truncate text-center text-[11px] leading-4 tracking-tight">{x.label}</span>
                {!!x.count && <span className="sr-only">({t("dashNav.unreadCount", { n: x.count })})</span>}
              </Link>
            </li>);
        })}
      </ul>
    </nav>
  );
}
