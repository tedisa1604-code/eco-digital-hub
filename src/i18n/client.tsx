"use client";
import { createContext, useContext, useMemo } from "react";
import en from "@locales/en.json";
import type { Locale } from "./config";
import { makeT, type Dict, type TFn } from "./core";

type Ctx = { locale: Locale; t: TFn };
const I18nCtx = createContext<Ctx | null>(null);

/** Receives only the active locale's messages from the server; English is bundled as the fallback. */
export function I18nProvider({ locale, messages, children }: { locale: Locale; messages: Dict; children: React.ReactNode }) {
  const value = useMemo(() => ({ locale, t: makeT(messages, en as Dict) }), [locale, messages]);
  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}

export function useT() {
  const c = useContext(I18nCtx);
  if (!c) throw new Error("useT must be used inside I18nProvider");
  return c;
}
