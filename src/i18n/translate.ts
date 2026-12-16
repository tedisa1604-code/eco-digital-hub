import en from "@locales/en.json";
import am from "@locales/am.json";
import ti from "@locales/ti.json";
import om from "@locales/om.json";
import aa from "@locales/aa.json";
import ar from "@locales/ar.json";
import so from "@locales/so.json";
import type { Locale } from "./config";
import { makeT, translateErrorWith, type Dict } from "./core";
export type { TFn, Vars } from "./core";

export const ALL_MESSAGES: Record<Locale, Dict> = { en: en as Dict, am: am as Dict, ti: ti as Dict, om: om as Dict, aa: aa as Dict, ar: ar as Dict, so: so as Dict };
export const tFor = (locale: Locale) => makeT(ALL_MESSAGES[locale], ALL_MESSAGES.en);
/** Server error messages are written in English in code; translate them through the flat "errors" table. */
export const translateError = (locale: Locale, message: string) => translateErrorWith(ALL_MESSAGES[locale], message);
