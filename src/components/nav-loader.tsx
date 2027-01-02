"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { BrandLoader } from "./brand-loader";

/**
 * Shows the brand animation over the page when a link to another page takes more than a moment to open
 * (for example while the server wakes up). Uses no Suspense boundary, so server redirects keep their real HTTP status.
 */
export function NavLoader({ labels }: { labels: [string, string, string] }) {
  const pathname = usePathname(), search = useSearchParams();
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // The new page is here: also cancel a loader that is still waiting to appear, or it would cover a page that opened quickly.
  useEffect(() => { clearTimeout(timer.current); setOn(false); }, [pathname, search]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setOn(true), 350); // quick pages never show it
    };
    const stop = () => { clearTimeout(timer.current); setOn(false); };
    // Capture phase: runs before Next's <Link> handler takes over the click.
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", stop);
    window.addEventListener("pageshow", stop);
    return () => { clearTimeout(timer.current); document.removeEventListener("click", onClick, true); window.removeEventListener("popstate", stop); window.removeEventListener("pageshow", stop); };
  }, []);
  useEffect(() => { if (!on) return; const t = setTimeout(() => setOn(false), 90_000); return () => clearTimeout(t); }, [on]);
  if (!on) return null;
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-canvas/95 backdrop-blur"><BrandLoader labels={labels} /></div>;
}
