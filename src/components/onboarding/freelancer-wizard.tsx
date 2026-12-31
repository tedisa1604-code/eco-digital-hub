"use client";
import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/client";
import { formatMoney } from "@/lib/validators";
import { useT } from "@/i18n/client";
import { Alert, Avatar } from "@/components/ui";
import { ChipsInput } from "./chips";

type Init = {
  fullName: string; phone: string; country: string; region: string; city: string; avatarUrl: string | null; title: string; bio: string; experience: string;
  education: string; languages: string[]; hourlyRate: string; rateCurrency: string; availability: string; skills: string[]; categoryIds: number[];
};

const STEPS = ["welcome", "title", "categories", "skills", "experience", "education", "languages", "bio", "rate", "details", "review"] as const;

function Shell({ step, title, sub, children, onBack, onNext, nextLabel, nextDisabled, busy }: {
  step: number; title: string; sub?: string; children: ReactNode; onBack?: () => void; onNext: () => void; nextLabel?: string; nextDisabled?: boolean; busy?: boolean;
}) {
  const { t } = useT();
  const total = STEPS.length - 1;
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {step > 0 && <p className="text-sm text-slate-500">{t("onboarding.stepOf", { n: step, total })}</p>}
        <h1 className="mt-2 text-2xl font-semibold leading-tight sm:text-3xl">{title}</h1>
        {sub && <p className="mt-3 max-w-2xl text-slate-600">{sub}</p>}
        <div className="mt-8">{children}</div>
      </div>
      <div className="sticky bottom-0 border-t border-slate-200 bg-white">
        {step > 0 && <div className="h-1 bg-slate-200"><div className="h-1 bg-brand transition-all" style={{ width: `${(step / total) * 100}%` }} /></div>}
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          {onBack ? <button type="button" className="btn-secondary" onClick={onBack}>{t("common.back")}</button> : <Link href="/dashboard/freelancer" className="text-sm font-semibold text-brand">{t("common.skipForNow")}</Link>}
          <button type="button" className="btn-primary min-w-[9rem]" onClick={onNext} disabled={nextDisabled || busy}>{busy ? t("common.saving") : nextLabel ?? t("common.next")}</button>
        </div>
      </div>
    </div>
  );
}

export function FreelancerWizard({ initial, categories, feePercent }: { initial: Init; categories: { id: number; name: string }[]; feePercent: number }) {
  const { t } = useT();
  const [i, setI] = useState(0);
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Init>(k: K, val: Init[K]) => setV((x) => ({ ...x, [k]: val }));
  const next = () => { setError(null); setI((n) => Math.min(n + 1, STEPS.length - 1)); window.scrollTo({ top: 0 }); };
  const back = () => { setError(null); setI((n) => Math.max(n - 1, 0)); window.scrollTo({ top: 0 }); };
  const rate = Number(v.hourlyRate) || 0;
  const step = STEPS[i];

  async function submit() {
    setBusy(true); setError(null);
    try {
      await api("/api/me/account", { method: "PATCH", body: { fullName: v.fullName, phone: v.phone, country: v.country, region: v.region, city: v.city } });
      await api("/api/me/freelancer-profile", { method: "PUT", body: {
        title: v.title, bio: v.bio, experience: v.experience, education: v.education, languages: v.languages,
        hourlyRate: v.hourlyRate || undefined, rateCurrency: v.rateCurrency, availability: v.availability, skills: v.skills, categoryIds: v.categoryIds } });
      location.href = "/dashboard/freelancer?welcome=1";
    } catch (e) {
      const msg = e instanceof ApiError ? `${e.message}${e.fields ? ": " + Object.entries(e.fields).map(([k, m]) => (m[0] === e.message ? k : `${k} — ${m[0]}`)).join("; ") : ""}` : t("common.networkError");
      setError(msg); setBusy(false);
    }
  }

  const ta = (k: "experience" | "education" | "bio", ph: string, rows = 8) => (
    <div><label htmlFor={k} className="sr-only">{t(`onboarding.f${k[0].toUpperCase()}${k.slice(1)}`)}</label>
      <textarea id={k} rows={rows} value={v[k]} onChange={(e) => set(k, e.target.value)} placeholder={ph} className="input" maxLength={5000} />
      <p className="mt-1 text-end text-xs text-slate-500">{v[k].length}/5000</p></div>);

  switch (step) {
    case "welcome": return (
      <Shell step={0} title={t("onboarding.welcomeTitle", { name: v.fullName.split(" ")[0] })} onNext={next} nextLabel={t("onboarding.getStarted")}>
        <ul className="space-y-5 text-navy">
          {[[t("onboarding.welcome1"), "👤"], [t("onboarding.welcome2"), "💼"], [t("onboarding.welcome3"), "🤝"]].map(([txt, e]) => (
            <li key={txt} className="flex items-center gap-4 border-b border-slate-200 pb-5"><span aria-hidden className="text-2xl">{e}</span><span className="text-lg">{txt}</span></li>))}
        </ul>
        <p className="mt-6 text-sm text-slate-500">{t("onboarding.welcomeNote")}</p>
      </Shell>);
    case "title": return (
      <Shell step={1} title={t("onboarding.titleTitle")} sub={t("onboarding.titleSub")}
        onBack={back} onNext={next} nextDisabled={v.title.trim().length < 2}>
        <label htmlFor="title" className="label">{t("onboarding.titleLabel")}</label>
        <input id="title" value={v.title} onChange={(e) => set("title", e.target.value)} maxLength={140} placeholder={t("onboarding.titlePlaceholder")} className="input h-12" />
      </Shell>);
    case "categories": return (
      <Shell step={2} title={t("onboarding.catTitle")} sub={t("onboarding.catSub")} onBack={back} onNext={next} nextDisabled={v.categoryIds.length === 0}>
        <fieldset><legend className="sr-only">{t("onboarding.categories")}</legend>
          <div className="grid gap-2 sm:grid-cols-2">{categories.map((c) => {
            const on = v.categoryIds.includes(c.id);
            return <label key={c.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 ${on ? "border-brand bg-brand-light/40" : "border-slate-300 hover:border-slate-500"}`}>
              <input type="checkbox" checked={on} disabled={!on && v.categoryIds.length >= 10} className="h-5 w-5 accent-brand"
                onChange={() => set("categoryIds", on ? v.categoryIds.filter((x) => x !== c.id) : [...v.categoryIds, c.id])} />
              <span className="text-sm font-medium text-navy">{c.name}</span></label>; })}</div></fieldset>
      </Shell>);
    case "skills": return (
      <Shell step={3} title={t("onboarding.skillsTitle")} sub={t("onboarding.skillsSub")}
        onBack={back} onNext={next} nextDisabled={v.skills.length === 0}>
        <ChipsInput label={t("onboarding.skillsLabel")} values={v.skills} onChange={(s) => set("skills", s)} max={15} suggestUrl={`/api/skills?category=${v.categoryIds.join(",")}`} placeholder={t("onboarding.skillsPlaceholder")} />
      </Shell>);
    case "experience": return (
      <Shell step={4} title={t("onboarding.expTitle")} sub={t("onboarding.expSub")} onBack={back} onNext={next} nextLabel={v.experience ? t("common.next") : t("common.skip")}>
        {ta("experience", t("onboarding.expPlaceholder"))}
      </Shell>);
    case "education": return (
      <Shell step={5} title={t("onboarding.eduTitle")} sub={t("onboarding.eduSub")} onBack={back} onNext={next} nextLabel={v.education ? t("common.next") : t("common.skip")}>
        {ta("education", t("onboarding.eduPlaceholder"), 5)}
      </Shell>);
    case "languages": return (
      <Shell step={6} title={t("onboarding.langTitle")} sub={t("onboarding.langSub")} onBack={back} onNext={next} nextDisabled={v.languages.length === 0}>
        <ChipsInput label={t("onboarding.langLabel")} values={v.languages} onChange={(s) => set("languages", s)} max={15} placeholder={t("onboarding.langPlaceholder")}
          presets={["English", "Amharic", "Afaan Oromo", "Tigrinya", "Somali", "Arabic", "French", "Swahili"]} />
      </Shell>);
    case "bio": return (
      <Shell step={7} title={t("onboarding.bioTitle")} sub={t("onboarding.bioSub")}
        onBack={back} onNext={next} nextDisabled={v.bio.trim().length < 50}>
        {ta("bio", t("onboarding.bioPlaceholder"))}
        {v.bio.trim().length < 50 && <p className="text-sm text-slate-600">{t("onboarding.bioMin")}</p>}
      </Shell>);
    case "rate": return (
      <Shell step={8} title={t("onboarding.rateTitle")} sub={t("onboarding.rateSub")}
        onBack={back} onNext={next} nextDisabled={rate <= 0}>
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
          <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="font-semibold text-navy">{t("onboarding.hourlyRate")}</p><p className="text-sm text-slate-600">{t("onboarding.rateHint")}</p></div>
            <div className="flex items-center gap-2">
              <label htmlFor="cur" className="sr-only">{t("onboarding.currency")}</label>
              <select id="cur" value={v.rateCurrency} onChange={(e) => set("rateCurrency", e.target.value)} className="input h-11 w-24"><option>USD</option><option>ETB</option></select>
              <label htmlFor="rate" className="sr-only">{t("onboarding.hourlyRate")}</label>
              <input id="rate" type="number" min="1" step="0.01" value={v.hourlyRate} onChange={(e) => set("hourlyRate", e.target.value)} className="input h-11 w-36 text-end" placeholder="0.00" />
              <span className="text-sm">{t("common.perHour")}</span></div>
          </div>
          <div className="flex items-center justify-between gap-3 p-5"><div><p className="font-semibold text-navy">{t("onboarding.serviceFee")}</p><p className="text-sm text-slate-600">{t("onboarding.serviceFeeHint", { pct: feePercent })}</p></div>
            <p className="shrink-0 font-medium text-navy">−{formatMoney((rate * feePercent) / 100, v.rateCurrency)}{t("common.perHour")}</p></div>
          <div className="flex items-center justify-between gap-3 p-5"><div><p className="font-semibold text-navy">{t("onboarding.youGet")}</p><p className="text-sm text-slate-600">{t("onboarding.youGetHint")}</p></div>
            <p className="shrink-0 text-lg font-semibold text-navy">{formatMoney(rate - (rate * feePercent) / 100, v.rateCurrency)}{t("common.perHour")}</p></div>
          <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"><p className="font-semibold text-navy">{t("onboarding.availability")}</p>
            <label htmlFor="avail" className="sr-only">{t("onboarding.availability")}</label>
            <select id="avail" value={v.availability} onChange={(e) => set("availability", e.target.value)} className="input h-11 sm:w-56">
              {["full_time", "part_time", "as_needed", "unavailable"].map((k) => <option key={k} value={k}>{t(`labels.availability.${k}`)}</option>)}</select></div>
        </div>
      </Shell>);
    case "details": return (
      <Shell step={9} title={t("onboarding.detailsTitle")} sub={t("onboarding.detailsSub")} onBack={back} onNext={next}>
        <div className="grid gap-8 sm:grid-cols-[180px_1fr]">
          <div className="flex flex-col items-center gap-3">
            <Avatar name={v.fullName} url={v.avatarUrl} size={140} />
            <label className="btn-secondary cursor-pointer">{t("onboarding.uploadPhoto")}
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={async (e) => {
                const file = e.target.files?.[0]; if (!file) return; const fd = new FormData(); fd.append("file", file);
                try { const r = await api<{ avatarUrl: string }>("/api/me/avatar", { form: fd }); set("avatarUrl", r.avatarUrl); } catch (er) { setError(er instanceof Error ? er.message : t("common.uploadFailed")); }
              }} /></label>
          </div>
          <div className="space-y-4">
            {error && <Alert>{error}</Alert>}
            <div><label htmlFor="country" className="label">{t("onboarding.country")}</label><input id="country" value={v.country} onChange={(e) => set("country", e.target.value)} className="input h-12" /></div>
            <div><label htmlFor="region" className="label">{t("settings.region")}</label><input id="region" value={v.region} onChange={(e) => set("region", e.target.value)} className="input h-12" /></div>
            <div><label htmlFor="city" className="label">{t("onboarding.city")}</label><input id="city" value={v.city} onChange={(e) => set("city", e.target.value)} className="input h-12" /></div>
            <div><label htmlFor="phone" className="label">{t("onboarding.phone")}</label><input id="phone" type="tel" value={v.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+251 9…" className="input h-12" /></div>
          </div>
        </div>
      </Shell>);
    default: return (
      <Shell step={10} title={t("onboarding.previewTitle")} sub={t("onboarding.previewSub")} onBack={back} onNext={submit} nextLabel={t("onboarding.submitProfile")} busy={busy}>
        {error && <div className="mb-4"><Alert>{error}</Alert></div>}
        <div className="rounded-2xl border border-slate-200 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Avatar name={v.fullName} url={v.avatarUrl} size={88} />
            <div><p className="text-2xl font-semibold text-navy">{v.fullName}</p><p className="text-sm">{[v.city, v.country].filter(Boolean).join(", ")}</p></div>
          </div>
          {([[t("onboarding.fTitle"), v.title, 1], [t("onboarding.fRate"), rate ? `${formatMoney(rate, v.rateCurrency)}${t("common.perHour")}` : "—", 8], [t("onboarding.fBio"), v.bio, 7], [t("onboarding.fSkills"), v.skills.join(", "), 3],
            [t("onboarding.fCategories"), categories.filter((c) => v.categoryIds.includes(c.id)).map((c) => c.name).join(", "), 2], [t("onboarding.fLanguages"), v.languages.join(", "), 6],
            [t("onboarding.fExperience"), v.experience || "—", 4], [t("onboarding.fEducation"), v.education || "—", 5]] as const).map(([k, val, s]) => (
            <div key={k} className="mt-5 flex items-start justify-between gap-4 border-t border-slate-200 pt-5">
              <div className="min-w-0"><p className="text-sm font-semibold text-navy">{k}</p><p className="mt-1 whitespace-pre-line text-sm">{val}</p></div>
              <button type="button" onClick={() => setI(s)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brand text-brand"><span aria-hidden>✎</span><span className="sr-only">{t("onboarding.editField", { field: k })}</span></button>
            </div>))}
        </div>
      </Shell>);
  }
}
