"use client";
import { useState } from "react";
import { useT } from "@/i18n/client";
export function HeroSearch() {
  const { t } = useT();
  const [kind, setKind] = useState<"talent" | "jobs">("talent");
  return (
    <form action={kind === "talent" ? "/freelancers" : "/jobs"} role="search" className="mt-10 max-w-2xl rounded-2xl bg-white p-2 shadow-lg">
      <div role="radiogroup" aria-label={t("home.searchFor")} className="flex flex-wrap gap-1 p-1">
        {(["talent", "jobs"] as const).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${kind === k ? "bg-navy text-white" : "text-navy hover:bg-canvas"}`}>{k === "talent" ? t("home.searchTalentTab") : t("home.searchJobsTab")}</button>))}
      </div>
      <div className="flex gap-2 p-1">
        <label htmlFor="hero-q" className="sr-only">{kind === "talent" ? t("home.searchTalentLabel") : t("home.searchJobsLabel")}</label>
        <input id="hero-q" name="q" className="input h-12 min-w-0 border-0 text-base focus:ring-0" placeholder={kind === "talent" ? t("home.searchTalentPlaceholder") : t("home.searchJobsPlaceholder")} />
        <button className="btn-primary h-12 shrink-0 px-6">{t("common.search")}</button>
      </div>
    </form>
  );
}
