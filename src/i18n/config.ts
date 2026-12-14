export const LOCALES = ["en", "am", "ti"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "edh_lang";
/** Native names shown in the language selector. */
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", am: "አማርኛ", ti: "ትግርኛ" };
/** BCP-47 tags used for Intl date/number formatting. */
export const INTL_TAG: Record<Locale, string> = { en: "en-GB", am: "am-ET", ti: "ti-ET" };
export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);
