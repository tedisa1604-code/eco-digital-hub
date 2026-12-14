import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, type Locale } from "./config";
import { ALL_MESSAGES, tFor } from "./translate";

/** Logged-in users: their saved preference (synced across devices). Visitors: cookie. Otherwise English. */
export const getLocale = cache(async (): Promise<Locale> => {
  const override = (await headers()).get("x-lang-override");
  if (isLocale(override)) return override; // explicit ?lang= link wins for that page view
  const user = await getCurrentUser();
  if (user?.preferredLanguage) return user.preferredLanguage;
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(c) ? c : DEFAULT_LOCALE;
});

/** Locale from the cookie only (no DB) — used where the user may not be known yet, e.g. during registration. */
export async function cookieLocale(): Promise<Locale> {
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(c) ? c : DEFAULT_LOCALE;
}

export async function getT() { return tFor(await getLocale()); }
/** Messages sent to the browser: the active language only (English fallback is bundled client-side). */
export async function getMessages() { const l = await getLocale(); return l === "en" ? {} : ALL_MESSAGES[l]; }
