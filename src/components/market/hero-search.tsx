"use client";
import { useState } from "react";
export function HeroSearch() {
  const [kind, setKind] = useState<"talent" | "jobs">("talent");
  return (
    <form action={kind === "talent" ? "/freelancers" : "/jobs"} role="search" className="mt-10 max-w-2xl rounded-2xl bg-white p-2 shadow-lg">
      <div role="radiogroup" aria-label="Search for" className="flex gap-1 p-1">
        {(["talent", "jobs"] as const).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${kind === k ? "bg-navy text-white" : "text-navy hover:bg-canvas"}`}>{k === "talent" ? "Find talent" : "Browse jobs"}</button>))}
      </div>
      <div className="flex gap-2 p-1">
        <label htmlFor="hero-q" className="sr-only">{kind === "talent" ? "Search for talent" : "Search for jobs"}</label>
        <input id="hero-q" name="q" className="input h-12 border-0 text-base focus:ring-0" placeholder={kind === "talent" ? "Search by role, skills, or keywords" : "Search jobs, e.g. WordPress, translation, logo"} />
        <button className="btn-primary h-12 shrink-0 px-6">Search</button>
      </div>
    </form>
  );
}
