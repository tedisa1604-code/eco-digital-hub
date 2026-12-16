"use client";
import { useState } from "react";
import { useT } from "@/i18n/client";
import { formatDate } from "@/i18n/dates";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "defaultValue" | "onChange"> & {
  value?: string; defaultValue?: string; onValueChange?: (v: string) => void;
};

/** Native date picker (Gregorian, as browsers provide) that also shows the chosen day in the Ethiopian calendar for Amharic, Tigrinya, Oromo and Afar. */
export function DateInput({ value, defaultValue, onValueChange, className = "input", ...rest }: Props) {
  const { locale } = useT();
  const [inner, setInner] = useState(defaultValue ?? "");
  const v = value ?? inner;
  return (
    <>
      <input {...rest} type="date" className={className} value={v} onChange={(e) => { setInner(e.target.value); onValueChange?.(e.target.value); }} />
      {locale !== "en" && /^\d{4}-\d{2}-\d{2}$/.test(v) && <span className="mt-1 block text-xs text-slate-500" aria-live="polite">{formatDate(v, locale)}</span>}
    </>
  );
}
