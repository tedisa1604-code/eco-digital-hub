"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/client";
import { LABELS, formatMoney } from "@/lib/validators";
import { Alert } from "@/components/ui";
import { ChipsInput } from "./chips";

type V = {
  title: string; categoryId: string; skills: string[]; duration: string; experienceLevel: string; freelancersNeeded: string;
  projectType: "fixed" | "hourly"; currency: string; budgetMin: string; budgetMax: string; description: string;
  expectedDeliveryDate: string; screeningQuestions: string[];
};
const STEPS = ["title", "skills", "scope", "budget", "description", "review"] as const;

function Split({ step, heading, sub, children, onBack, onNext, nextLabel, nextDisabled }: {
  step: number; heading: string; sub: string; children: ReactNode; onBack?: () => void; onNext?: () => void; nextLabel: string; nextDisabled?: boolean;
}) {
  return (
    <div className="flex min-h-[calc(100vh-9rem)] flex-col">
      <div className="grid flex-1 gap-10 py-6 lg:grid-cols-2 lg:py-12">
        <div>
          <p className="text-sm text-slate-500">{step}/5 · Job post</p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">{heading}</h1>
          <p className="mt-4 text-slate-600">{sub}</p>
        </div>
        <div>{children}</div>
      </div>
      <div className="sticky bottom-0 -mx-4 border-t border-slate-200 bg-white sm:-mx-6">
        <div className="h-1 bg-slate-200"><div className="h-1 bg-brand transition-all" style={{ width: `${(step / 5) * 100}%` }} /></div>
        <div className="flex items-center justify-between px-4 py-4 sm:px-6">
          {onBack ? <button type="button" className="btn-secondary" onClick={onBack}>Back</button> : <span />}
          {onNext && <button type="button" className="btn-primary min-w-[10rem]" onClick={onNext} disabled={nextDisabled}>{nextLabel}</button>}
        </div>
      </div>
    </div>
  );
}

export function JobWizard({ categories, welcome }: { categories: { id: number; name: string }[]; welcome: boolean }) {
  const [i, setI] = useState(0);
  const [v, setV] = useState<V>({ title: "", categoryId: "", skills: [], duration: "1_3_months", experienceLevel: "intermediate", freelancersNeeded: "1",
    projectType: "fixed", currency: "ETB", budgetMin: "", budgetMax: "", description: "", expectedDeliveryDate: "", screeningQuestions: [] });
  const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const set = <K extends keyof V>(k: K, val: V[K]) => setV((x) => ({ ...x, [k]: val }));
  const go = (n: number) => { setError(null); setI(n); window.scrollTo({ top: 0 }); };
  const step = STEPS[i];
  const min = Number(v.budgetMin), max = Number(v.budgetMax);

  async function post(publish: boolean) {
    setBusy(true); setError(null);
    try {
      const r = await api<{ job: { id: string } }>("/api/jobs", { body: { ...v, categoryId: Number(v.categoryId), freelancersNeeded: Number(v.freelancersNeeded),
        budgetMin: v.budgetMin || "0", screeningQuestions: v.screeningQuestions.map((q) => q.trim()).filter(Boolean), publish } });
      location.href = `/dashboard/client/jobs/${r.job.id}?posted=${publish ? 1 : 0}`;
    } catch (e) {
      setError(e instanceof ApiError ? `${e.message}${e.fields ? " — " + Object.entries(e.fields).map(([k, m]) => `${k}: ${m[0]}`).join("; ") : ""}` : "Network error");
      setBusy(false);
    }
  }

  const radioCards = <T extends string>(name: string, value: T, onChange: (x: T) => void, opts: [T, string, string?][]) => (
    <div className="space-y-2">{opts.map(([k, l, d]) => (
      <label key={k} className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 ${value === k ? "border-brand bg-brand-light/40" : "border-slate-200 hover:border-slate-400"}`}>
        <input type="radio" name={name} checked={value === k} onChange={() => onChange(k)} className="mt-1 h-4 w-4 accent-brand" />
        <span><span className="block font-semibold text-navy">{l}</span>{d && <span className="block text-sm text-slate-600">{d}</span>}</span>
      </label>))}</div>);

  switch (step) {
    case "title": return (
      <Split step={1} heading="Let’s start with a strong title." sub="This helps your job post stand out to the right candidates. It’s the first thing they’ll see, so make it count!"
        onNext={() => go(1)} nextLabel="Next: Skills" nextDisabled={v.title.trim().length < 5 || !v.categoryId}>
        {welcome && <div className="mb-6"><Alert kind="success">Welcome to Eco Digital Hub! Let’s post your first job. We sent a verification link to your email — you’ll need it before publishing.</Alert></div>}
        <label htmlFor="title" className="label">Write a title for your job post</label>
        <input id="title" value={v.title} onChange={(e) => set("title", e.target.value)} maxLength={160} className="input h-12" placeholder="e.g. WordPress website for a coffee export business" />
        <p className="mt-6 text-sm font-semibold text-navy">Example titles</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
          <li>Build a responsive website for an NGO</li><li>Translate a 20-page report from English to Amharic</li><li>Social media manager for a new café in Addis Ababa</li></ul>
        <label htmlFor="cat" className="label mt-6">Job category</label>
        <select id="cat" value={v.categoryId} onChange={(e) => set("categoryId", e.target.value)} className="input h-12">
          <option value="">Choose a category</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </Split>);
    case "skills": return (
      <Split step={2} heading="What are the main skills required for your work?" sub="Add up to 15 skills. These help us show your job to the right freelancers."
        onBack={() => go(0)} onNext={() => go(2)} nextLabel="Next: Scope" nextDisabled={v.skills.length === 0}>
        <ChipsInput label="Search skills or add your own" values={v.skills} onChange={(s) => set("skills", s)} max={15} suggestUrl="/api/skills" placeholder="Type a skill and press Enter" />
      </Split>);
    case "scope": return (
      <Split step={3} heading="Next, estimate the scope of your work." sub="Consider the size of your project and the time it will take."
        onBack={() => go(1)} onNext={() => go(3)} nextLabel="Next: Budget">
        <fieldset><legend className="mb-2 text-lg font-semibold text-navy">How long will your work take?</legend>
          {radioCards("duration", v.duration, (x) => set("duration", x), Object.entries(LABELS.duration) as [string, string][])}</fieldset>
        <fieldset className="mt-8"><legend className="mb-2 text-lg font-semibold text-navy">What level of experience will it need?</legend>
          {radioCards("exp", v.experienceLevel, (x) => set("experienceLevel", x), [["entry", "Entry", "Looking for someone relatively new to this field"],
            ["intermediate", "Intermediate", "Looking for substantial experience in this field"], ["expert", "Expert", "Looking for comprehensive and deep expertise"]])}</fieldset>
        <label htmlFor="fn" className="label mt-8">How many freelancers do you need?</label>
        <input id="fn" type="number" min="1" max="50" value={v.freelancersNeeded} onChange={(e) => set("freelancersNeeded", e.target.value)} className="input h-12 w-32" />
      </Split>);
    case "budget": return (
      <Split step={4} heading="Tell us about your budget." sub="This will help us match you to talent within your range."
        onBack={() => go(2)} onNext={() => go(4)} nextLabel="Next: Description" nextDisabled={!(max > 0) || (v.projectType === "hourly" && !(min > 0)) || (min > max)}>
        <div className="grid gap-3 sm:grid-cols-2">
          {([["hourly", "Hourly rate", "⏱"], ["fixed", "Fixed price", "🏷"]] as const).map(([k, l, e]) => (
            <label key={k} className={`relative cursor-pointer rounded-xl border-2 p-5 ${v.projectType === k ? "border-brand bg-brand-light/40" : "border-slate-200 hover:border-slate-400"}`}>
              <input type="radio" name="ptype" checked={v.projectType === k} onChange={() => set("projectType", k)} className="sr-only" />
              <span aria-hidden className="text-2xl">{e}</span><span className="mt-3 block text-lg font-semibold text-navy">{l}</span>
              <span aria-hidden className={`absolute right-4 top-4 h-5 w-5 rounded-full border-2 ${v.projectType === k ? "border-brand bg-brand" : "border-slate-400"}`} />
            </label>))}
        </div>
        <label htmlFor="cur" className="label mt-6">Currency</label>
        <select id="cur" value={v.currency} onChange={(e) => set("currency", e.target.value)} className="input h-12 w-48"><option value="ETB">ETB — Ethiopian Birr</option><option value="USD">USD — US Dollar</option></select>
        {v.projectType === "hourly" ? (
          <div className="mt-6 grid grid-cols-2 gap-4">
            <div><label htmlFor="bmin" className="label">From</label><div className="flex items-center gap-2"><input id="bmin" type="number" min="1" value={v.budgetMin} onChange={(e) => set("budgetMin", e.target.value)} className="input h-12" /><span>/hr</span></div></div>
            <div><label htmlFor="bmax" className="label">To</label><div className="flex items-center gap-2"><input id="bmax" type="number" min="1" value={v.budgetMax} onChange={(e) => set("budgetMax", e.target.value)} className="input h-12" /><span>/hr</span></div></div>
          </div>) : (
          <div className="mt-6"><label htmlFor="bmax2" className="label">What is the best cost estimate for your project?</label>
            <input id="bmax2" type="number" min="1" value={v.budgetMax} onChange={(e) => { set("budgetMax", e.target.value); set("budgetMin", e.target.value); }} className="input h-12 w-60" />
            <p className="mt-2 text-sm text-slate-600">You can negotiate the final amount with the freelancer you hire.</p></div>)}
        {min > max && <p className="field-error">“From” can’t be higher than “To”.</p>}
      </Split>);
    case "description": return (
      <Split step={5} heading="Start the conversation." sub="Talent are looking for: clear expectations about your task or deliverables, the skills required, good communication, and details about how you or your team like to work."
        onBack={() => go(3)} onNext={() => go(5)} nextLabel="Review job post" nextDisabled={v.description.trim().length < 30}>
        <label htmlFor="desc" className="label">Describe what you need</label>
        <textarea id="desc" rows={10} value={v.description} onChange={(e) => set("description", e.target.value)} maxLength={20000} className="input" placeholder="Already have a description? Paste it here!" />
        <p className="mt-1 text-xs text-slate-500">{v.description.trim().length < 30 ? `At least 30 characters (${v.description.trim().length}/30)` : `${v.description.length} characters`}</p>
        <label htmlFor="due" className="label mt-6">Expected delivery date (optional)</label>
        <input id="due" type="date" value={v.expectedDeliveryDate} onChange={(e) => set("expectedDeliveryDate", e.target.value)} className="input h-12 w-60" />
        <fieldset className="mt-6"><legend className="label">Screening questions (optional, up to 5)</legend>
          <div className="space-y-2">{v.screeningQuestions.map((q, n) => (
            <div key={n} className="flex gap-2"><label htmlFor={`sq${n}`} className="sr-only">Question {n + 1}</label>
              <input id={`sq${n}`} value={q} maxLength={300} onChange={(e) => set("screeningQuestions", v.screeningQuestions.map((x, j) => (j === n ? e.target.value : x)))} className="input" />
              <button type="button" className="btn-secondary" onClick={() => set("screeningQuestions", v.screeningQuestions.filter((_, j) => j !== n))}>Remove</button></div>))}
            {v.screeningQuestions.length < 5 && <button type="button" className="btn-secondary" onClick={() => set("screeningQuestions", [...v.screeningQuestions, ""])}>+ Add a question</button>}</div></fieldset>
      </Split>);
    default: {
      const cat = categories.find((c) => String(c.id) === v.categoryId)?.name;
      const rows: [string, string, number][] = [["Title", v.title, 0], ["Category", cat ?? "", 0], ["Skills", v.skills.join(", "), 1],
        ["Scope", `${LABELS.duration[v.duration as keyof typeof LABELS.duration]} · ${LABELS.experience[v.experienceLevel as keyof typeof LABELS.experience]} · ${v.freelancersNeeded} freelancer(s)`, 2],
        ["Budget", v.projectType === "hourly" ? `${formatMoney(v.budgetMin, v.currency)} – ${formatMoney(v.budgetMax, v.currency)} /hr` : `Fixed price · ${formatMoney(v.budgetMax, v.currency)}`, 3],
        ["Description", v.description, 4], ["Screening questions", v.screeningQuestions.filter(Boolean).join("\n") || "None", 4]];
      return (
        <div className="py-6 lg:py-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <h1 className="text-3xl font-semibold">Job details</h1>
            <div className="flex gap-2">
              <button type="button" className="btn-secondary" disabled={busy} onClick={() => post(false)}>Save as a draft</button>
              <button type="button" className="btn-primary" disabled={busy} onClick={() => post(true)}>{busy ? "Posting…" : "Post this job"}</button>
            </div>
          </div>
          {error && <div className="mt-4"><Alert>{error}</Alert></div>}
          <div className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {rows.map(([k, val, s]) => (
              <div key={k} className="flex items-start justify-between gap-4 p-5 sm:p-6">
                <div className="min-w-0"><p className="text-sm font-semibold text-navy">{k}</p><p className="mt-1 whitespace-pre-line break-words text-sm">{val}</p></div>
                <button type="button" onClick={() => go(s)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brand text-brand"><span aria-hidden>✎</span><span className="sr-only">Edit {k}</span></button>
              </div>))}
          </div>
          <p className="mt-4 text-sm text-slate-600">You can add attachments after posting. <Link href="/dashboard/client/jobs" className="font-semibold text-brand">Back to your job posts</Link></p>
        </div>);
    }
  }
}
