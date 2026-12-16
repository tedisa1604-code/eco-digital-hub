import { INTL_TAG, ETHIOPIAN_CALENDAR, type Locale } from "./config";

/**
 * Dates for display. English, Arabic and Somali use the Gregorian calendar; Amharic, Tigrinya, Oromo and Afar use the
 * Ethiopian calendar (e.g. "ታኅሣሥ 5፣ 2019 ዓ.ም."), all in Addis Ababa time.
 * Date-only values ("2026-12-21") are treated as calendar days, never shifted by time zone.
 */
type DateLike = Date | string | number;
const TZ = "Africa/Addis_Ababa";
const isDateOnly = (v: DateLike) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const toDate = (v: DateLike) => (isDateOnly(v) ? new Date(`${v}T12:00:00Z`) : new Date(v));
const ethiopic = (l: Locale) => ETHIOPIAN_CALENDAR.includes(l);
const tag = (l: Locale) => (ethiopic(l) ? `${INTL_TAG[l]}-u-ca-ethiopic` : INTL_TAG[l]);
const ERA = "ዓ.ም.";

/**
 * Oromo and Afar use the Ethiopian calendar too, written in Latin script. The date library has no Ethiopian month
 * names for them, so the 13 months and the weekdays are listed here.
 */
const LATIN: Partial<Record<Locale, { months: string[]; days: string[] }>> = {
  om: { months: ["Fulbaana", "Onkoloolessa", "Sadaasa", "Muddee", "Amajjii", "Guraandhala", "Bitootessa", "Elba", "Caamsaa", "Waxabajjii", "Adoolessa", "Hagayya", "Qaammee"],
        days: ["Dilbata", "Wiixata", "Qibxata", "Roobii", "Kamiisa", "Jimaata", "Sanbata"] },
  aa: { months: ["Maskaram", "Tiqimti", "Hidaar", "Taahsas", "Tir", "Yakatiit", "Magaabit", "Miyaazya", "Ginbot", "Sane", "Hamle", "Nahaase", "Paagume"],
        days: ["Acaada", "Etleeni", "Talaata", "Arbaqa", "Kamiisi", "Gumqata", "Sabti"] },
};
/** Ethiopian-calendar day, month (1–13), year and weekday (0 = Sunday) in Addis Ababa time. */
function ethParts(d: Date) {
  const p = new Intl.DateTimeFormat("en-u-ca-ethiopic", { timeZone: TZ, day: "numeric", month: "numeric", year: "numeric" }).formatToParts(d);
  const n = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short" }).format(d));
  return { day: n("day"), month: n("month"), year: n("year"), weekday: wd };
}

function parts(d: Date, l: Locale, opts: Intl.DateTimeFormatOptions) {
  const p = new Intl.DateTimeFormat(tag(l), { timeZone: TZ, ...opts }).formatToParts(d);
  return (type: Intl.DateTimeFormatPartTypes) => p.find((x) => x.type === type)?.value ?? "";
}

/** "14 December 2026" / "ታኅሣሥ 5፣ 2019 ዓ.ም." */
export function formatDate(v: DateLike, l: Locale): string {
  const d = toDate(v);
  if (!ethiopic(l)) return new Intl.DateTimeFormat(tag(l), { timeZone: TZ, day: "numeric", month: "long", year: "numeric" }).format(d);
  const L = LATIN[l];
  if (L) { const e = ethParts(d); return `${e.day} ${L.months[e.month - 1]} ${e.year}`; }
  const g = parts(d, l, { day: "numeric", month: "long", year: "numeric" });
  return `${g("month")} ${g("day")}፣ ${g("year")} ${ERA}`;
}

/** "14 Dec, 09:30" / "ታኅሣሥ 5፣ 3:30" — for message times. Ethiopian clock hours are not used; times stay in the 24-hour day. */
export function formatDateTime(v: DateLike, l: Locale): string {
  const d = toDate(v);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(d);
  if (!ethiopic(l)) return `${new Intl.DateTimeFormat(tag(l), { timeZone: TZ, day: "numeric", month: "short" }).format(d)}, ${time}`;
  const L = LATIN[l];
  if (L) { const e = ethParts(d); return `${e.day} ${L.months[e.month - 1]}, ${time}`; }
  const g = parts(d, l, { day: "numeric", month: "long" });
  return `${g("month")} ${g("day")}፣ ${time}`;
}

/** "Monday, 14 December" / "ሰኞ፣ ታኅሣሥ 5" */
export function formatWeekday(v: DateLike, l: Locale): string {
  const d = toDate(v);
  if (!ethiopic(l)) return new Intl.DateTimeFormat(tag(l), { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(d);
  const L = LATIN[l];
  if (L) { const e = ethParts(d); return `${L.days[e.weekday]}, ${e.day} ${L.months[e.month - 1]}`; }
  const g = parts(d, l, { weekday: "long", day: "numeric", month: "long" });
  return `${g("weekday")}፣ ${g("month")} ${g("day")}`;
}

/** "2026" / "2019 ዓ.ም." */
export function formatYear(v: DateLike, l: Locale): string {
  const d = toDate(v);
  if (!ethiopic(l)) return String(d.getUTCFullYear());
  if (LATIN[l]) return String(ethParts(d).year);
  return `${parts(d, l, { year: "numeric" })("year")} ${ERA}`;
}
