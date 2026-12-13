import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { LogoutButton } from "./logout-button";

export const NAV = [
  { href: "/", label: "Home" }, { href: "/freelancers", label: "Find Talent" }, { href: "/jobs", label: "Find Work" },
  { href: "/categories", label: "Categories" }, { href: "/how-it-works", label: "How It Works" }, { href: "/about", label: "About Us" },
];

export async function Header() {
  const user = await getCurrentUser();
  const dash = user ? (user.roles.includes("admin") ? "/admin" : "/dashboard") : null;
  return (
    <>
    {process.env.PREVIEW_MODE === "true" && (
      <div className="bg-gold px-4 py-2 text-center text-sm font-medium text-navy">
        Preview version — try it out and send feedback from <strong>Help &amp; Support</strong> after signing up. Payments aren’t active.
      </div>)}
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Link href="/" aria-label="Eco Digital Hub home"><Logo /></Link>
        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV.slice(1).map((n) => (
              <li key={n.href}><Link href={n.href} className="rounded-md px-3 py-2 text-sm font-medium text-navy no-underline hover:bg-brand-light">{n.label}</Link></li>
            ))}
          </ul>
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          {user ? (<>
            <Link href={dash!} className="btn-secondary no-underline">Dashboard</Link>
            <LogoutButton />
          </>) : (<>
            <Link href="/login" className="btn-secondary no-underline">Log in</Link>
            <Link href="/register" className="btn-primary no-underline">Join Eco Digital Hub</Link>
          </>)}
        </div>
        <MobileMenu nav={NAV} loggedIn={!!user} dashHref={dash} />
      </div>
    </header>
    </>
  );
}
