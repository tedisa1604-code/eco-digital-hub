"use client";
import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/client";
import { LABELS, formatMoney } from "@/lib/validators";
import { Alert, Avatar } from "@/components/ui";
import { ChipsInput } from "./chips";

type Init = {
  fullName: string; phone: string; country: string; city: string; avatarUrl: string | null; title: string; bio: string; experience: string;
  education: string; languages: string[]; hourlyRate: string; rateCurrency: string; availability: string; skills: string[]; categoryIds: number[];
};

const STEPS = ["welcome", "title", "categories", "skills", "experience", "education", "languages", "bio", "rate", "details", "review"] as const;

function Shell({ step, title, sub, children, onBack, onNext, nextLabel = "Next", nextDisabled, busy }: {
  step: number; title: string; sub?: string; children: ReactNode; onBack?: () => void; onNext: () => void; nextLabel?: string; nextDisabled?: boolean; busy?: boolean;
}) {
  const total = STEPS.length - 1;
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {step > 0 && <p className="text-sm text-slate-500">{step}/{total}</p>}
        <h1 className="mt-2 text-2xl font-semibold leading-tight sm:text-3xl">{title}</h1>
        {sub && <p className="mt-3 max-w-2xl text-slate-600">{sub}</p>}
        <div className="mt-8">{children}</div>
      </div>
      <div className="sticky bottom-0 border-t border-slate-200 bg-white">
        {step > 0 && <div className="h-1 bg-slate-200"><div className="h-1 bg-brand transition-all" style={{ width: `${(step / total) * 100}%` }} /></div>}
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          {onBack ? <button type="button" className="btn-secondary" onClick={onBack}>Back</button> : <Link href="/dashboard/freelancer" className="text-sm font-semibold text-brand">Skip for now</Link>}
          <button type="button" className="btn-primary min-w-[9rem]" onClick={onNext} disabled={nextDisabled || busy}>{busy ? "Saving…" : nextLabel}</button>
        </div>
      </div>
    </div>
  );
}

export function FreelancerWizard({ initial, categories, feePercent }: { initial: Init; categories: { id: number; name: string }[]; feePercent: number }) {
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
      await api("/api/me/account", { method: "PATCH", body: { fullName: v.fullName, phone: v.phone, country: v.country, city: v.city } });
      await api("/api/me/freelancer-profile", { method: "PUT", body: {
        title: v.title, bio: v.bio, experience: v.experience, education: v.education, languages: v.languages,
        hourlyRate: v.hourlyRate || undefined, rateCurrency: v.rateCurrency, availability: v.availability, skills: v.skills, categoryIds: v.categoryIds } });
      location.href = "/dashboard/freelancer?welcome=1";
    } catch (e) {
      const msg = e instanceof ApiError ? `${e.message}${e.fields ? ": " + Object.entries(e.fields).map(([k, m]) => `${k} — ${m[0]}`).join("; ") : ""}` : "Network error";
      setError(msg); setBusy(false);
    }
  }

  const ta = (k: "experience" | "education" | "bio", ph: string, rows = 8) => (
    <div><label htmlFor={k} className="sr-only">{k}</label>
      <textarea id={k} rows={rows} value={v[k]} onChange={(e) => set(k, e.target.value)} placeholder={ph} className="input" maxLength={5000} />
      <p className="mt-1 text-right text-xs text-slate-500">{v[k].length}/5000</p></div>);

  switch (step) {
    case "welcome": return (
      <Shell step={0} title={`Hey ${v.fullName.split(" ")[0]}. Ready for your next big opportunity?`} onNext={next} nextLabel="Get started">
        <ul className="space-y-5 text-navy">
          {[["Answer a few questions and start building your profile", "👤"], ["Apply for open roles or list services for clients to buy", "💼"], ["Get paid safely and know we’re there to help", "🤝"]].map(([t, e]) => (
            <li key={t} className="flex items-center gap-4 border-b border-slate-200 pb-5"><span aria-hidden className="text-2xl">{e}</span><span className="text-lg">{t}</span></li>))}
        </ul>
        <p className="mt-6 text-sm text-slate-500">It only takes 5–10 minutes and you can edit it later. We’ll save it when you finish.</p>
      </Shell>);
    case "title": return (
      <Shell step={1} title="Got it. Now, add a title to tell the world what you do." sub="It’s the very first thing clients see, so make it count. Stand out by describing your expertise in your own words."
        onBack={back} onNext={next} nextDisabled={v.title.trim().length < 2}>
        <label htmlFor="title" className="label">Your professional role</label>
        <input id="title" value={v.title} onChange={(e) => set("title", e.target.value)} maxLength={140} placeholder="Example: Full-stack developer | Amharic–English translator" className="input h-12" />
      </Shell>);
    case "categories": return (
      <Shell step={2} title="Great, so what kind of work are you here to do?" sub="Pick up to 10 categories. You can change these later." onBack={back} onNext={next} nextDisabled={v.categoryIds.length === 0}>
        <fieldset><legend className="sr-only">Categories</legend>
          <div className="grid gap-2 sm:grid-cols-2">{categories.map((c) => {
            const on = v.categoryIds.includes(c.id);
            return <label key={c.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 ${on ? "border-brand bg-brand-light/40" : "border-slate-300 hover:border-slate-500"}`}>
              <input type="checkbox" checked={on} disabled={!on && v.categoryIds.length >= 10} className="h-5 w-5 accent-brand"
                onChange={() => set("categoryIds", on ? v.categoryIds.filter((x) => x !== c.id) : [...v.categoryIds, c.id])} />
              <span className="text-sm font-medium text-navy">{c.name}</span></label>; })}</div></fieldset>
      </Shell>);
    case "skills": return (
      <Shell step={3} title="Nearly there! What work are you here to do?" sub="Your skills show clients what you can offer, and help us choose which jobs to recommend to you."
        onBack={back} onNext={next} nextDisabled={v.skills.length === 0}>
        <ChipsInput label="Your skills" values={v.skills} onChange={(s) => set("skills", s)} max={15} suggestUrl="/api/skills" placeholder="Enter skills here" />
      </Shell>);
    case "experience": return (
      <Shell step={4} title="If you have relevant work experience, add it here." sub="Freelancers who add their experience are twice as likely to win work. If you’re just starting out, you can skip this." onBack={back} onNext={next} nextLabel={v.experience ? "Next" : "Skip"}>
        {ta("experience", "e.g. Web developer at Addis Software (2021–present): built e-commerce sites for 15 local businesses…")}
      </Shell>);
    case "education": return (
      <Shell step={5} title="Clients like to know what you know — add your education here." sub="You don’t have to have a degree. Adding any relevant education helps make your profile more visible." onBack={back} onNext={next} nextLabel={v.education ? "Next" : "Skip"}>
        {ta("education", "e.g. BSc Computer Science, Addis Ababa University, 2020", 5)}
      </Shell>);
    case "languages": return (
      <Shell step={6} title="Looking good. Next, tell us which languages you speak." sub="Clients often search by language." onBack={back} onNext={next} nextDisabled={v.languages.length === 0}>
        <ChipsInput label="Languages" values={v.languages} onChange={(s) => set("languages", s)} max={15} placeholder="Add a language"
          presets={["English", "Amharic", "Afaan Oromo", "Tigrinya", "Somali", "Arabic", "French", "Swahili"]} />
      </Shell>);
    case "bio": return (
      <Shell step={7} title="Great. Now write a bio to tell the world about yourself." sub="Help people get to know you at a glance. What work do you do best? Tell them clearly, using paragraphs or bullet points."
        onBack={back} onNext={next} nextDisabled={v.bio.trim().length < 50}>
        {ta("bio", "Enter your top skills, experiences, and interests. This is one of the first things clients will see on your profile.")}
        {v.bio.trim().length < 50 && <p className="text-sm text-slate-600">At least 50 characters.</p>}
      </Shell>);
    case "rate": return (
      <Shell step={8} title="Now, let’s set your hourly rate." sub="Clients will see this rate on your profile and in search results once you publish. You can adjust it every time you submit a proposal."
        onBack={back} onNext={next} nextDisabled={rate <= 0}>
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
          <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="font-semibold text-navy">Hourly rate</p><p className="text-sm text-slate-600">Total amount the client will see.</p></div>
            <div className="flex items-center gap-2">
              <label htmlFor="cur" className="sr-only">Currency</label>
              <select id="cur" value={v.rateCurrency} onChange={(e) => set("rateCurrency", e.target.value)} className="input h-11 w-24"><option>USD</option><option>ETB</option></select>
              <label htmlFor="rate" className="sr-only">Hourly rate</label>
              <input id="rate" type="number" min="1" step="0.01" value={v.hourlyRate} onChange={(e) => set("hourlyRate", e.target.value)} className="input h-11 w-36 text-right" placeholder="0.00" />
              <span className="text-sm">/hr</span></div>
          </div>
          <div className="flex items-center justify-between p-5"><div><p className="font-semibold text-navy">Service fee</p><p className="text-sm text-slate-600">Eco Digital Hub service fee ({feePercent}%).</p></div>
            <p className="font-medium text-navy">−{formatMoney((rate * feePercent) / 100, v.rateCurrency)}/hr</p></div>
          <div className="flex items-center justify-between p-5"><div><p className="font-semibold text-navy">You’ll get</p><p className="text-sm text-slate-600">The estimated amount you’ll receive after service fees.</p></div>
            <p className="text-lg font-semibold text-navy">{formatMoney(rate - (rate * feePercent) / 100, v.rateCurrency)}/hr</p></div>
          <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"><p className="font-semibold text-navy">Availability</p>
            <label htmlFor="avail" className="sr-only">Availability</label>
            <select id="avail" value={v.availability} onChange={(e) => set("availability", e.target.value)} className="input h-11 sm:w-56">
              {Object.entries(LABELS.availability).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        </div>
      </Shell>);
    case "details": return (
      <Shell step={9} title="A few last details, then you can check and publish your profile." sub="A professional photo helps you build trust with your clients." onBack={back} onNext={next}>
        <div className="grid gap-8 sm:grid-cols-[180px_1fr]">
          <div className="flex flex-col items-center gap-3">
            <Avatar name={v.fullName} url={v.avatarUrl} size={140} />
            <label className="btn-secondary cursor-pointer">Upload photo
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={async (e) => {
                const file = e.target.files?.[0]; if (!file) return; const fd = new FormData(); fd.append("file", file);
                try { const r = await api<{ avatarUrl: string }>("/api/me/avatar", { form: fd }); set("avatarUrl", r.avatarUrl); } catch (er) { setError(er instanceof Error ? er.message : "Upload failed"); }
              }} /></label>
          </div>
          <div className="space-y-4">
            {error && <Alert>{error}</Alert>}
            <div><label htmlFor="country" className="label">Country</label><input id="country" value={v.country} onChange={(e) => set("country", e.target.value)} className="input h-12" /></div>
            <div><label htmlFor="city" className="label">City</label><input id="city" value={v.city} onChange={(e) => set("city", e.target.value)} className="input h-12" /></div>
            <div><label htmlFor="phone" className="label">Phone</label><input id="phone" type="tel" value={v.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+251 9…" className="input h-12" /></div>
          </div>
        </div>
      </Shell>);
    default: return (
      <Shell step={10} title="Preview your profile" sub="Looking good! Make any edits you want, then submit your profile." onBack={back} onNext={submit} nextLabel="Submit profile" busy={busy}>
        {error && <div className="mb-4"><Alert>{error}</Alert></div>}
        <div className="rounded-2xl border border-slate-200 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Avatar name={v.fullName} url={v.avatarUrl} size={88} />
            <div><p className="text-2xl font-semibold text-navy">{v.fullName}</p><p className="text-sm">{[v.city, v.country].filter(Boolean).join(", ")}</p></div>
          </div>
          {([["Title", v.title, 1], ["Hourly rate", rate ? `${formatMoney(rate, v.rateCurrency)}/hr` : "—", 8], ["Bio", v.bio, 7], ["Skills", v.skills.join(", "), 3],
            ["Categories", categories.filter((c) => v.categoryIds.includes(c.id)).map((c) => c.name).join(", "), 2], ["Languages", v.languages.join(", "), 6],
            ["Experience", v.experience || "—", 4], ["Education", v.education || "—", 5]] as const).map(([k, val, s]) => (
            <div key={k} className="mt-5 flex items-start justify-between gap-4 border-t border-slate-200 pt-5">
              <div className="min-w-0"><p className="text-sm font-semibold text-navy">{k}</p><p className="mt-1 whitespace-pre-line text-sm">{val}</p></div>
              <button type="button" onClick={() => setI(s)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brand text-brand"><span aria-hidden>✎</span><span className="sr-only">Edit {k}</span></button>
            </div>))}
        </div>
      </Shell>);
  }
}
