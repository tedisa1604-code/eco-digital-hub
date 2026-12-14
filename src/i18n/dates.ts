import { INTL_TAG, type Locale } from "./config";

/**
 * Dates for display. English uses the Gregorian calendar; Amharic and Tigrinya use the
 * Ethiopian calendar (e.g. "ታኅሣሥ 5፣ 2019 ዓ.ም."), all in Addis Ababa time.
 * Date-only values ("2026-12-21") are treated as calendar days, never shifted by time zone.
 */
type DateLike = Date | string | number;
const TZ = "Africa/Addis_Ababa";
const isDateOnly = (v: DateLike) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const toDate = (v: DateLike) => (isDateOnly(v) ? new Date(`${v}T12:00:00Z`) : new Date(v));
const ethiopic = (l: Locale) => l !== "en";
const tag = (l: Locale) => (ethiopic(l) ? `${INTL_TAG[l]}-u-ca-ethiopic` : INTL_TAG[l]);
const ERA = "ዓ.ም.";

function parts(d: Date, l: Locale, opts: Intl.DateTimeFormatOptions) {
  const p = new Intl.DateTimeFormat(tag(l), { timeZone: TZ, ...opts }).formatToParts(d);
  return (type: Intl.DateTimeFormatPartTypes) => p.find((x) => x.type === type)?.value ?? "";
}

/** "14 December 2026" / "ታኅሣሥ 5፣ 2019 ዓ.ም." */
export function formatDate(v: DateLike, l: Locale): string {
  const d = toDate(v);
  if (!ethiopic(l)) return new Intl.DateTimeFormat(tag(l), { timeZone: TZ, day: "numeric", month: "long", year: "numeric" }).format(d);
  const g = parts(d, l, { day: "numeric", month: "long", year: "numeric" });
  return `${g("month")} ${g("day")}፣ ${g("year")} ${ERA}`;
}

/** "14 Dec, 09:30" / "ታኅሣሥ 5፣ 3:30" — for message times. Ethiopian clock hours are not used; times stay in the 24-hour day. */
export function formatDateTime(v: DateLike, l: Locale): string {
  const d = toDate(v);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(d);
  if (!ethiopic(l)) return `${new Intl.DateTimeFormat(tag(l), { timeZone: TZ, day: "numeric", month: "short" }).format(d)}, ${time}`;
  const g = parts(d, l, { day: "numeric", month: "long" });
  return `${g("month")} ${g("day")}፣ ${time}`;
}

/** "Monday, 14 December" / "ሰኞ፣ ታኅሣሥ 5" */
export function formatWeekday(v: DateLike, l: Locale): string {
  const d = toDate(v);
  if (!ethiopic(l)) return new Intl.DateTimeFormat(tag(l), { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(d);
  const g = parts(d, l, { weekday: "long", day: "numeric", month: "long" });
  return `${g("weekday")}፣ ${g("month")} ${g("day")}`;
}

/** "2026" / "2019 ዓ.ም." */
export function formatYear(v: DateLike, l: Locale): string {
  const d = toDate(v);
  if (!ethiopic(l)) return String(d.getUTCFullYear());
  return `${parts(d, l, { year: "numeric" })("year")} ${ERA}`;
}
