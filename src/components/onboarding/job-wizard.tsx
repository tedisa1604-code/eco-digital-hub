"use client";
import { useState, type ReactNode } from "react";
import { DateInput } from "@/components/date-input";
import Link from "next/link";
import { api, ApiError } from "@/lib/client";
import { formatMoney } from "@/lib/validators";
import { useT } from "@/i18n/client";
import { Alert } from "@/components/ui";
import { ChipsInput } from "./chips";

type V = {
  title: string; categoryId: string; skills: string[]; duration: string; experienceLevel: string; freelancersNeeded: string;
  projectType: "fixed" | "hourly"; currency: string; budgetMin: string; budgetMax: string; description: string;
  expectedDeliveryDate: string; applicationDeadline: string; screeningQuestions: string[];
};
const STEPS = ["title", "skills", "scope", "budget", "description", "review"] as const;

function Split({ step, heading, sub, children, onBack, onNext, nextLabel, nextDisabled }: {
  step: number; heading: string; sub: string; children: ReactNode; onBack?: () => void; onNext?: () => void; nextLabel: string; nextDisabled?: boolean;
}) {
  const { t } = useT();
  return (
    <div className="flex min-h-[calc(100vh-9rem)] flex-col">
      <div className="grid flex-1 gap-10 py-6 lg:grid-cols-2 lg:py-12">
        <div>
          <p className="text-sm text-slate-500">{t("jobWizard.stepOf", { n: step })}</p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">{heading}</h1>
          <p className="mt-4 text-slate-600">{sub}</p>
        </div>
        <div>{children}</div>
      </div>
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] -mx-4 lg:bottom-0 border-t border-slate-200 bg-white sm:-mx-6">
        <div className="h-1 bg-slate-200"><div className="h-1 bg-brand transition-all" style={{ width: `${(step / 5) * 100}%` }} /></div>
        <div className="flex items-center justify-between px-4 py-4 sm:px-6">
          {onBack ? <button type="button" className="btn-secondary" onClick={onBack}>{t("common.back")}</button> : <span />}
          {onNext && <button type="button" className="btn-primary min-w-[10rem]" onClick={onNext} disabled={nextDisabled}>{nextLabel}</button>}
        </div>
      </div>
    </div>
  );
}

export function JobWizard({ categories, welcome }: { categories: { id: number; name: string }[]; welcome: boolean }) {
  const { t } = useT();
  const [i, setI] = useState(0);
  const [v, setV] = useState<V>({ title: "", categoryId: "", skills: [], duration: "1_3_months", experienceLevel: "intermediate", freelancersNeeded: "1",
    projectType: "fixed", currency: "ETB", budgetMin: "", budgetMax: "", description: "", expectedDeliveryDate: "", applicationDeadline: "", screeningQuestions: [] });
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
      setError(e instanceof ApiError ? `${e.message}${e.fields ? " — " + Object.entries(e.fields).map(([k, m]) => (m[0] === e.message ? k : `${k}: ${m[0]}`)).join("; ") : ""}` : t("common.networkError"));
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
      <Split step={1} heading={t("jobWizard.titleHeading")} sub={t("jobWizard.titleSub")}
        onNext={() => go(1)} nextLabel={t("jobWizard.next", { step: t("jobWizard.stepSkills") })} nextDisabled={v.title.trim().length < 5 || !v.categoryId}>
        {welcome && <div className="mb-6"><Alert kind="success">{t("jobWizard.welcome")}</Alert></div>}
        <label htmlFor="title" className="label">{t("jobWizard.titleLabel")}</label>
        <input id="title" value={v.title} onChange={(e) => set("title", e.target.value)} maxLength={160} className="input h-12" placeholder={t("jobWizard.titlePlaceholder")} />
        <p className="mt-6 text-sm font-semibold text-navy">{t("jobWizard.examples")}</p>
        <ul className="mt-2 list-disc space-y-1 ps-5 text-sm text-slate-600">
          <li>{t("jobWizard.ex1")}</li><li>{t("jobWizard.ex2")}</li><li>{t("jobWizard.ex3")}</li></ul>
        <label htmlFor="cat" className="label mt-6">{t("jobWizard.category")}</label>
        <select id="cat" value={v.categoryId} onChange={(e) => set("categoryId", e.target.value)} className="input h-12">
          <option value="">{t("jobWizard.chooseCategory")}</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </Split>);
    case "skills": return (
      <Split step={2} heading={t("jobWizard.skillsHeading")} sub={t("jobWizard.skillsSub")}
        onBack={() => go(0)} onNext={() => go(2)} nextLabel={t("jobWizard.next", { step: t("jobWizard.stepScope") })} nextDisabled={v.skills.length === 0}>
        <ChipsInput label={t("jobWizard.skillsLabel")} values={v.skills} onChange={(s) => set("skills", s)} max={15} suggestUrl={`/api/skills?category=${v.categoryId}`} placeholder={t("jobWizard.skillsPlaceholder")} />
      </Split>);
    case "scope": return (
      <Split step={3} heading={t("jobWizard.scopeHeading")} sub={t("jobWizard.scopeSub")}
        onBack={() => go(1)} onNext={() => go(3)} nextLabel={t("jobWizard.next", { step: t("jobWizard.stepBudget") })}>
        <fieldset><legend className="mb-2 text-lg font-semibold text-navy">{t("jobWizard.howLong")}</legend>
          {radioCards("duration", v.duration, (x) => set("duration", x), ["lt_1_month", "1_3_months", "3_6_months", "gt_6_months"].map((k) => [k, t(`labels.duration.${k}`)] as [string, string]))}</fieldset>
        <fieldset className="mt-8"><legend className="mb-2 text-lg font-semibold text-navy">{t("jobWizard.experience")}</legend>
          {radioCards("exp", v.experienceLevel, (x) => set("experienceLevel", x), ["entry", "intermediate", "expert"].map((k) => [k, t(`labels.experienceShort.${k}`), t(`labels.experienceHint.${k}`)] as [string, string, string]))}</fieldset>
        <label htmlFor="fn" className="label mt-8">{t("jobWizard.howMany")}</label>
        <input id="fn" type="number" min="1" max="50" value={v.freelancersNeeded} onChange={(e) => set("freelancersNeeded", e.target.value)} className="input h-12 w-32" />
      </Split>);
    case "budget": return (
      <Split step={4} heading={t("jobWizard.budgetHeading")} sub={t("jobWizard.budgetSub")}
        onBack={() => go(2)} onNext={() => go(4)} nextLabel={t("jobWizard.next", { step: t("jobWizard.stepDescription") })} nextDisabled={!(max > 0) || (v.projectType === "hourly" && !(min > 0)) || (min > max)}>
        <div className="grid gap-3 sm:grid-cols-2">
          {([["hourly", t("jobWizard.hourly"), "⏱"], ["fixed", t("jobWizard.fixed"), "🏷"]] as const).map(([k, l, e]) => (
            <label key={k} className={`relative cursor-pointer rounded-xl border-2 p-5 ${v.projectType === k ? "border-brand bg-brand-light/40" : "border-slate-200 hover:border-slate-400"}`}>
              <input type="radio" name="ptype" checked={v.projectType === k} onChange={() => set("projectType", k)} className="sr-only" />
              <span aria-hidden className="text-2xl">{e}</span><span className="mt-3 block text-lg font-semibold text-navy">{l}</span>
              <span aria-hidden className={`absolute end-4 top-4 h-5 w-5 rounded-full border-2 ${v.projectType === k ? "border-brand bg-brand" : "border-slate-400"}`} />
            </label>))}
        </div>
        <label htmlFor="cur" className="label mt-6">{t("jobWizard.currency")}</label>
        <select id="cur" value={v.currency} onChange={(e) => set("currency", e.target.value)} className="input h-12 sm:w-64"><option value="ETB">{t("labels.currency.ETB")}</option><option value="USD">{t("labels.currency.USD")}</option></select>
        {v.projectType === "hourly" ? (
          <div className="mt-6 grid grid-cols-2 gap-4">
            <div><label htmlFor="bmin" className="label">{t("jobWizard.from")}</label><div className="flex items-center gap-2"><input id="bmin" type="number" min="1" value={v.budgetMin} onChange={(e) => set("budgetMin", e.target.value)} className="input h-12" /><span>{t("common.perHour")}</span></div></div>
            <div><label htmlFor="bmax" className="label">{t("jobWizard.to")}</label><div className="flex items-center gap-2"><input id="bmax" type="number" min="1" value={v.budgetMax} onChange={(e) => set("budgetMax", e.target.value)} className="input h-12" /><span>{t("common.perHour")}</span></div></div>
          </div>) : (
          <div className="mt-6"><label htmlFor="bmax2" className="label">{t("jobWizard.fixedQuestion")}</label>
            <input id="bmax2" type="number" min="1" value={v.budgetMax} onChange={(e) => { set("budgetMax", e.target.value); set("budgetMin", e.target.value); }} className="input h-12 w-60" />
            <p className="mt-2 text-sm text-slate-600">{t("jobWizard.fixedHint")}</p></div>)}
        {min > max && <p className="field-error">{t("jobWizard.fromHigher")}</p>}
      </Split>);
    case "description": return (
      <Split step={5} heading={t("jobWizard.descHeading")} sub={t("jobWizard.descSub")}
        onBack={() => go(3)} onNext={() => go(5)} nextLabel={t("jobWizard.review")} nextDisabled={v.description.trim().length < 30}>
        <label htmlFor="desc" className="label">{t("jobWizard.descLabel")}</label>
        <textarea id="desc" rows={10} value={v.description} onChange={(e) => set("description", e.target.value)} maxLength={20000} className="input" placeholder={t("jobWizard.descPlaceholder")} />
        <p className="mt-1 text-xs text-slate-500">{v.description.trim().length < 30 ? t("jobWizard.descMin", { n: v.description.trim().length }) : t("jobWizard.descCount", { n: v.description.length })}</p>
        <label htmlFor="due" className="label mt-6">{t("jobWizard.due")}</label>
        <DateInput id="due" value={v.expectedDeliveryDate} onValueChange={(val) => set("expectedDeliveryDate", val)} className="input h-12 w-60" />
        <label htmlFor="appdl" className="label mt-6">{t("jobForm.applicationDeadline")}</label>
        <DateInput id="appdl" value={v.applicationDeadline} onValueChange={(val) => set("applicationDeadline", val)} className="input h-12 w-60" />
        <p className="mt-1 text-xs text-slate-500">{t("jobForm.applicationDeadlineHint")}</p>
        <fieldset className="mt-6"><legend className="label">{t("jobWizard.questions")}</legend>
          <div className="space-y-2">{v.screeningQuestions.map((q, n) => (
            <div key={n} className="flex gap-2"><label htmlFor={`sq${n}`} className="sr-only">{t("jobWizard.question", { n: n + 1 })}</label>
              <input id={`sq${n}`} value={q} maxLength={300} onChange={(e) => set("screeningQuestions", v.screeningQuestions.map((x, j) => (j === n ? e.target.value : x)))} className="input" />
              <button type="button" className="btn-secondary" onClick={() => set("screeningQuestions", v.screeningQuestions.filter((_, j) => j !== n))}>{t("common.remove")}</button></div>))}
            {v.screeningQuestions.length < 5 && <button type="button" className="btn-secondary" onClick={() => set("screeningQuestions", [...v.screeningQuestions, ""])}>{t("jobWizard.addQuestion")}</button>}</div></fieldset>
      </Split>);
    default: {
      const cat = categories.find((c) => String(c.id) === v.categoryId)?.name;
      const rows: [string, string, number][] = [[t("jobWizard.rTitle"), v.title, 0], [t("jobWizard.rCategory"), cat ?? "", 0], [t("jobWizard.rSkills"), v.skills.join(", "), 1],
        [t("jobWizard.rScope"), t("jobWizard.scopeSummary", { duration: t(`labels.duration.${v.duration}`), experience: t(`labels.experience.${v.experienceLevel}`), n: v.freelancersNeeded }), 2],
        [t("jobWizard.rBudget"), v.projectType === "hourly" ? `${formatMoney(v.budgetMin, v.currency)} – ${formatMoney(v.budgetMax, v.currency)} ${t("common.perHour")}` : t("jobWizard.fixedSummary", { amount: formatMoney(v.budgetMax, v.currency) }), 3],
        [t("jobWizard.rDescription"), v.description, 4], [t("jobWizard.rQuestions"), v.screeningQuestions.filter(Boolean).join("\n") || t("common.none"), 4]];
      return (
        <div className="py-6 lg:py-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <h1 className="text-3xl font-semibold">{t("jobWizard.detailsTitle")}</h1>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary" disabled={busy} onClick={() => post(false)}>{t("jobWizard.saveDraft")}</button>
              <button type="button" className="btn-primary" disabled={busy} onClick={() => post(true)}>{busy ? t("jobWizard.posting") : t("jobWizard.post")}</button>
            </div>
          </div>
          {error && <div className="mt-4"><Alert>{error}</Alert></div>}
          <div className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {rows.map(([k, val, s]) => (
              <div key={k} className="flex items-start justify-between gap-4 p-5 sm:p-6">
                <div className="min-w-0"><p className="text-sm font-semibold text-navy">{k}</p><p className="mt-1 whitespace-pre-line break-words text-sm">{val}</p></div>
                <button type="button" onClick={() => go(s)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brand text-brand"><span aria-hidden>✎</span><span className="sr-only">{t("onboarding.editField", { field: k })}</span></button>
              </div>))}
          </div>
          <p className="mt-4 text-sm text-slate-600">{t("jobWizard.attachLater")} <Link href="/dashboard/client/jobs" className="font-semibold text-brand">{t("jobWizard.backToPosts")}</Link></p>
        </div>);
    }
  }
}
