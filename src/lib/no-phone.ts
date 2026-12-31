import "server-only";
import { getLocale } from "@/i18n/server";
import { translateError } from "@/i18n/translate";
import { HttpError } from "./api";
import { PHONE_BLOCKED_FORM, containsPhone } from "./phone-guard";

/** Refuses a form when any of its texts contains a phone number, and marks the fields that do. */
export async function assertNoPhone(fields: Record<string, string | string[] | null | undefined>) {
  const bad = Object.keys(fields).filter((k) => [fields[k] ?? []].flat().some(containsPhone));
  if (!bad.length) return;
  const msg = translateError(await getLocale(), PHONE_BLOCKED_FORM);
  throw new HttpError(422, PHONE_BLOCKED_FORM, Object.fromEntries(bad.map((k) => [k, [msg]])));
}
