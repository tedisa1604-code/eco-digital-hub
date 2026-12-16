"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Main menu with the current section marked (underline + aria-current), as in the home design. */
export function NavLinks({ nav }: { nav: { href: string; label: string }[] }) {
  const path = usePathname() ?? "/";
  return (
    <ul className="flex items-center gap-0.5 2xl:gap-1">
      {nav.map((n) => {
        const on = n.href === "/" ? path === "/" : path === n.href || path.startsWith(`${n.href}/`);
        return (
          <li key={n.href}>
            <Link href={n.href} aria-current={on ? "page" : undefined}
              className={`relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-2 text-sm font-medium 2xl:px-3 2xl:text-[15px] no-underline hover:bg-brand-light ${on ? "text-brand" : "text-navy"}`}>
              {n.href === "/" && <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden><path d="M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1v-9Z" fill="currentColor" /></svg>}
              {n.label}
              {on && <span aria-hidden className="absolute inset-x-2 -bottom-0.5 2xl:inset-x-3 h-0.5 rounded-full bg-brand" />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
