"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Public pages that signed-in people use as part of the phone app (jobs, talent) share its dark look. Other pages keep the site's own. */
export function MemberSkin({ children }: { children: ReactNode }) {
  const path = usePathname();
  const inApp = ["/jobs", "/freelancers"].some((p) => path === p || path.startsWith(p + "/"));
  return <div className={`pb-16 lg:pb-0 ${inApp ? "app-dark min-h-screen bg-canvas" : ""}`}>{children}</div>;
}
