"use client";
import { useEffect, useId, useState } from "react";
import { useT } from "@/i18n/client";

/** Tag input with optional server suggestions (used for skills and languages). */
export function ChipsInput({ label, values, onChange, max, suggestUrl, placeholder, presets = [] }: {
  label: string; values: string[]; onChange: (v: string[]) => void; max: number; suggestUrl?: string; placeholder: string; presets?: string[];
}) {
  const { t } = useT();
  const id = useId(); const [text, setText] = useState(""); const [sugs, setSugs] = useState<string[]>([]);
  useEffect(() => {
    if (!suggestUrl || text.trim().length < 1) { setSugs([]); return; }
    const t = setTimeout(async () => {
      const r = await fetch(`${suggestUrl}?q=${encodeURIComponent(text.trim())}`).then((x) => x.json()).catch(() => ({ items: [] }));
      setSugs((r.items ?? []).map((i: { name: string }) => i.name).filter((n: string) => !values.includes(n)).slice(0, 8));
    }, 200);
    return () => clearTimeout(t);
  }, [text, suggestUrl, values]);
  const add = (v: string) => { const s = v.trim(); if (s && !values.some((x) => x.toLowerCase() === s.toLowerCase()) && values.length < max) onChange([...values, s]); setText(""); setSugs([]); };
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <div className="flex min-h-12 flex-wrap items-center gap-2 rounded-lg border border-slate-400 bg-white p-2 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/30">
        {values.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 rounded-full bg-brand-light px-3 py-1 text-sm font-medium text-brand-dark">{v}
            <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} className="ms-1 rounded-full px-1 hover:bg-brand/20"><span aria-hidden>×</span><span className="sr-only">{t("onboarding.removeChip", { v })}</span></button>
          </span>))}
        <input id={id} value={text} onChange={(e) => setText(e.target.value)} placeholder={values.length >= max ? t("onboarding.chipsMax", { max }) : placeholder} disabled={values.length >= max}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(text); } else if (e.key === "Backspace" && !text && values.length) onChange(values.slice(0, -1)); }}
          className="min-w-[10rem] flex-1 border-0 bg-transparent px-1 py-1 text-sm focus:outline-none" />
      </div>
      <p className="mt-1 text-xs text-slate-500">{t("onboarding.chipsHint", { n: values.length, max })}</p>
      {(sugs.length > 0 || presets.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-2" aria-label={t("onboarding.suggestions")}>
          {(sugs.length ? sugs : presets.filter((p) => !values.includes(p))).map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="rounded-full border border-slate-300 px-3 py-1 text-sm text-navy hover:border-brand hover:text-brand">+ {s}</button>))}
        </div>)}
    </div>
  );
}
