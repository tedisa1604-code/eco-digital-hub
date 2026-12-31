export const LOCALES = ["en", "am", "ti", "om", "aa", "ar", "so"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "edh_lang";
/** Native names shown in the language selector. */
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", am: "አማርኛ", ti: "ትግርኛ", om: "Afaan Oromoo", aa: "Qafar af", ar: "العربية", so: "Soomaali" };
/** Shorter names for the compact picker in the header, where space is tight. */
export const LOCALE_SHORT: Record<Locale, string> = { ...LOCALE_NAMES, om: "Oromoo", aa: "Qafar af" };
/** Languages whose translation is a first draft awaiting review by native speakers: shown with a Beta notice. */
export const BETA_LOCALES: readonly Locale[] = ["aa"];
/** Languages with menu labels too long for the one-line desktop menu; they always use the menu button. */
export const LONG_NAV_LOCALES: readonly Locale[] = ["om", "aa", "ar", "so"];
/** Languages written right to left: the page gets dir="rtl". */
export const RTL_LOCALES: readonly Locale[] = ["ar"];
/** Languages that show dates in the Ethiopian calendar; the others use the Gregorian calendar. */
export const ETHIOPIAN_CALENDAR: readonly Locale[] = ["am", "ti", "om", "aa"];
/** Languages written in Ethiopic script (font, line height and Ethiopian-calendar punctuation). */
export const ETHIOPIC_SCRIPT: readonly Locale[] = ["am", "ti"];
/** BCP-47 tags used for Intl date/number formatting. */
export const INTL_TAG: Record<Locale, string> = { en: "en-GB", am: "am-ET", ti: "ti-ET", om: "om-ET", aa: "aa-ET", ar: "ar-ET", so: "so-ET" };
export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);
