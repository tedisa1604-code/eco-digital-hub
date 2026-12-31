"use client";
import { useEffect, useId, useState } from "react";
import { useT } from "@/i18n/client";

const STARTERS_SHOWN = 16;

/**
 * Tag input with optional server suggestions (used for skills and languages). With `suggestUrl` it offers skills before anything
 * is typed and then the best matches first. With `name` it also works inside a plain form: the values are sent comma-separated.
 */
export function ChipsInput({ label, values, onChange, max, suggestUrl, placeholder, name, error, required, presets = [] }: {
  label: string; values: string[]; onChange: (v: string[]) => void; max: number; suggestUrl?: string; placeholder: string;
  name?: string; error?: string; required?: boolean; presets?: string[];
}) {
  const { t } = useT();
  const id = useId(); const [text, setText] = useState(""); const [sugs, setSugs] = useState<string[]>([]);
  const q = text.trim(), full = values.length >= max;
  useEffect(() => {
    if (!suggestUrl) return;
    let stale = false;
    const timer = setTimeout(async () => {
      const r = await fetch(`${suggestUrl}${suggestUrl.includes("?") ? "&" : "?"}q=${encodeURIComponent(q)}`).then((x) => x.json()).catch(() => ({ items: [] }));
      if (!stale) setSugs((r.items ?? []).map((i: { name: string }) => i.name));
    }, q ? 150 : 0);
    return () => { stale = true; clearTimeout(timer); };
  }, [q, suggestUrl]);

  const has = (list: string[], s: string) => list.some((x) => x.toLowerCase() === s.toLowerCase());
  /** Adds one or more comma-separated values, written the way the site's list writes them. */
  const add = (raw: string) => {
    const next = [...values];
    for (const part of raw.split(",")) {
      const s = part.trim().slice(0, 80), known = [...sugs, ...presets].find((x) => x.toLowerCase() === s.toLowerCase()) ?? s;
      if (s && !has(next, known) && next.length < max) next.push(known);
    }
    if (next.length !== values.length) onChange(next);
    setText("");
  };
  const shown = full ? [] : (suggestUrl ? sugs : presets.filter((p) => p.toLowerCase().includes(q.toLowerCase()))).filter((s) => !has(values, s)).slice(0, STARTERS_SHOWN);
  return (
    <div>
      <label htmlFor={id} className="label">{label}{required && <span className="text-red-600" aria-hidden> *</span>}</label>
      {name && <input type="hidden" name={name} value={[...values, ...(q && !full ? [q] : [])].join(", ")} />}
      <div className="flex min-h-12 flex-wrap items-center gap-2 rounded-lg border border-slate-400 bg-white p-2 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/30">
        {values.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 rounded-full bg-brand-light px-3 py-1 text-sm font-medium text-brand-dark">{v}
            <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} className="ms-1 rounded-full px-1 hover:bg-brand/20"><span aria-hidden>×</span><span className="sr-only">{t("onboarding.removeChip", { v })}</span></button>
          </span>))}
        <input id={id} value={text} autoComplete="off" placeholder={full ? t("onboarding.chipsMax", { max }) : placeholder} disabled={full}
          // Phone keyboards often don't report the comma key, so look for it in the text.
          onChange={(e) => (e.target.value.includes(",") ? add(e.target.value) : setText(e.target.value))}
          onKeyDown={(e) => { if (e.nativeEvent.isComposing) return; if (e.key === "Enter") { e.preventDefault(); add(text); } else if (e.key === "Backspace" && !text && values.length) onChange(values.slice(0, -1)); }}
          className="min-w-[10rem] flex-1 border-0 bg-transparent px-1 py-1 text-sm focus:outline-none" />
      </div>
      {error ? <p role="alert" className="field-error">{error}</p> : <p className="mt-1 text-xs text-slate-500">{t("onboarding.chipsHint", { n: values.length, max })}</p>}
      {shown.length > 0 && (
        <div className="mt-3">
          <p className="mb-2 text-xs font-semibold text-slate-600">{t("onboarding.suggestions")}</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("onboarding.suggestions")}>
            {shown.map((s) => (
              <button key={s} type="button" onClick={() => add(s)} className="rounded-full border border-slate-300 px-3 py-1 text-sm text-navy hover:border-brand hover:text-brand">+ {s}</button>))}
          </div>
        </div>)}
    </div>
  );
}
