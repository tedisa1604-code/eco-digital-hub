export const LOCALES = ["en", "am", "ti", "om"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "edh_lang";
/** Native names shown in the language selector. */
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", am: "አማርኛ", ti: "ትግርኛ", om: "Afaan Oromoo" };
/** Shorter names for the compact picker in the header, where space is tight. */
export const LOCALE_SHORT: Record<Locale, string> = { ...LOCALE_NAMES, om: "Oromoo" };
/** Languages written in Ethiopic script (font, line height and Ethiopian-calendar punctuation). */
export const ETHIOPIC_SCRIPT: readonly Locale[] = ["am", "ti"];
/** BCP-47 tags used for Intl date/number formatting. */
export const INTL_TAG: Record<Locale, string> = { en: "en-GB", am: "am-ET", ti: "ti-ET", om: "om-ET" };
export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);
