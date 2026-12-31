"use client";
import Link from "next/link";
import { createContext, useContext, useState } from "react";
import { useT } from "@/i18n/client";

type Role = "hire" | "work";
const RoleContext = createContext<{ role: Role; setRole: (r: Role) => void }>({ role: "hire", setRole: () => {} });

/** The visitor's choice on the home page. It steers the search box, the main button and the category links together. */
export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<Role>("hire");
  return <RoleContext.Provider value={{ role, setRole }}>{children}</RoleContext.Provider>;
}

/** Visitors: "I want to hire" / "I want to work" open the matching sign-up form. Members already have an account, so for them it switches the search. */
export function RoleSearch({ signedIn }: { signedIn: boolean }) {
  const { t } = useT();
  const { role, setRole } = useContext(RoleContext);
  const hire = role === "hire";
  return (
    <div className="mt-7 max-w-xl">
      {!signedIn ? (
        <div className="flex flex-wrap gap-3">
          <Link href="/register?role=client" className="inline-flex min-h-[48px] items-center rounded-full bg-white px-6 text-base font-semibold leading-tight text-navy no-underline hover:bg-brand-light">{t("home.iWantToHire")}</Link>
          <Link href="/register?role=freelancer" className="inline-flex min-h-[48px] items-center rounded-full border-2 border-white px-6 text-base font-semibold leading-tight text-white no-underline hover:bg-white/10">{t("home.iWantToWork")}</Link>
          <p className="w-full text-base text-slate-100">{t("auth.haveAccount")} <Link href="/login" className="inline-flex min-h-[44px] items-center font-semibold text-white underline underline-offset-4 hover:text-[#2DD4BF]">{t("auth.logInLink")}</Link></p>
        </div>
      ) : <div role="group" aria-label={t("home.searchFor")} className="inline-flex max-w-full gap-1 rounded-3xl bg-white/10 p-1">
        {(["hire", "work"] as const).map((r) => (
          <button key={r} type="button" aria-pressed={role === r} onClick={() => setRole(r)}
            className={`min-h-[48px] rounded-3xl px-5 text-base font-semibold leading-tight transition-colors sm:px-6 ${role === r ? "bg-white text-navy" : "text-white hover:bg-white/10"}`}>
            {t(r === "hire" ? "home.iWantToHire" : "home.iWantToWork")}
          </button>))}
      </div>}
      <form action={hire ? "/freelancers" : "/jobs"} role="search" className="mt-3">
        <div className="flex items-center rounded-full bg-white p-1.5 focus-within:ring-4 focus-within:ring-[#5FD3B8]/60">
          <svg viewBox="0 0 24 24" className="ms-3 h-6 w-6 shrink-0 text-navy" aria-hidden><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m20 20-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          <label htmlFor="hero-q" className="sr-only">{t(hire ? "home.searchTalentLabel" : "home.searchJobsLabel")}</label>
          <input id="hero-q" name="q" className="h-11 min-w-0 flex-1 border-0 bg-transparent px-3 text-base text-navy placeholder:text-slate-500 focus:outline-none focus:ring-0"
            placeholder={t(hire ? "home.searchTalentPlaceholder" : "home.searchJobsPlaceholder")} />
          <button className="h-11 shrink-0 rounded-full bg-brand px-5 text-base font-semibold text-white hover:bg-brand-dark sm:px-8">{t("common.search")}</button>
        </div>
      </form>
      {!signedIn ? <Link href="/jobs" className="mt-3 inline-flex min-h-[44px] items-center gap-2 text-base font-semibold text-white underline underline-offset-4 hover:text-[#2DD4BF]">
        {t("nav.findWork")} <span aria-hidden className="inline-block rtl:rotate-180">→</span>
      </Link> : <Link href={hire ? "/dashboard/client/jobs/new" : "/jobs"} className="mt-3 inline-flex min-h-[44px] items-center gap-2 text-base font-semibold text-white underline underline-offset-4 hover:text-[#2DD4BF]">
        {t(hire ? "home.postJob" : "nav.findWork")} <span aria-hidden className="inline-block rtl:rotate-180">→</span>
      </Link>}
    </div>
  );
}

export type HomeCategory = { id: number; name: string; jobs: number; talent: number; icon: React.ReactNode };

/** Categories lead to freelancers or to jobs, whichever the visitor came for; the ones with results come first. */
export function RoleCategories({ items, more }: { items: HomeCategory[]; more: React.ReactNode }) {
  const { t } = useT();
  const hire = useContext(RoleContext).role === "hire";
  const n = (c: HomeCategory) => (hire ? c.talent : c.jobs);
  const card = "card flex h-full flex-col gap-2 p-4 no-underline transition-colors hover:border-brand sm:flex-row sm:items-center sm:gap-3.5";
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[...items].sort((a, b) => n(b) - n(a)).map((c) => (
        <li key={c.id}>
          <Link href={`/${hire ? "freelancers" : "jobs"}?category=${c.id}`} className={card}>
            <span className="shrink-0 text-brand">{c.icon}</span>
            <span className="min-w-0">
              <span className="block font-semibold leading-snug text-navy">{c.name}</span>
              {n(c) > 0 && <span className="block text-sm text-brand">{t(hire ? (n(c) === 1 ? "talent.count_one" : "talent.count_other") : n(c) === 1 ? "home.openJobs_one" : "home.openJobs_other", { n: n(c) })}</span>}
            </span>
          </Link>
        </li>))}
      <li><Link href="/categories" className={card}>{more}</Link></li>
    </ul>
  );
}
