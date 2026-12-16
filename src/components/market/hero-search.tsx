"use client";
import { useState } from "react";
import { useT } from "@/i18n/client";

/** Pill search from the home design. A small switch chooses whether to search freelancers or jobs. */
export function HeroSearch() {
  const { t } = useT();
  const [kind, setKind] = useState<"talent" | "jobs">("talent");
  return (
    <form action={kind === "talent" ? "/freelancers" : "/jobs"} role="search" className="mt-8 max-w-xl">
      <div role="radiogroup" aria-label={t("home.searchFor")} className="mb-2 flex flex-wrap gap-1">
        {(["talent", "jobs"] as const).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
            className={`rounded-full px-3 py-1 text-sm font-semibold transition ${kind === k ? "bg-white text-navy" : "text-white hover:bg-white/10"}`}>
            {k === "talent" ? t("home.searchTalentTab") : t("home.searchJobsTab")}
          </button>))}
      </div>
      <div className="flex items-center rounded-full bg-white p-1.5 shadow-lg ring-1 ring-white/20 focus-within:ring-4 focus-within:ring-[#5FD3B8]/60">
        <svg viewBox="0 0 24 24" className="ms-3 h-6 w-6 shrink-0 text-navy" aria-hidden><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m20 20-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        <label htmlFor="hero-q" className="sr-only">{kind === "talent" ? t("home.searchTalentLabel") : t("home.searchJobsLabel")}</label>
        <input id="hero-q" name="q" className="h-11 min-w-0 flex-1 border-0 bg-transparent px-3 text-base text-navy placeholder:text-slate-500 focus:outline-none focus:ring-0"
          placeholder={kind === "talent" ? t("home.searchTalentPlaceholder") : t("home.searchJobsPlaceholder")} />
        <button className="h-11 shrink-0 rounded-full bg-brand px-5 text-base font-semibold text-white hover:bg-brand-dark sm:px-8">{t("common.search")}</button>
      </div>
    </form>
  );
}
