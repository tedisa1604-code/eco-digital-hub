import Link from "next/link";
import { getLocale, getT } from "@/i18n/server";
import { BETA_LOCALES } from "@/i18n/config";

/**
 * Shown while a language is a first draft (Afar for now). The English line is always included, because a reader
 * should be able to understand the warning even where the draft translation is wrong.
 */
export async function BetaNotice() {
  const locale = await getLocale();
  if (!BETA_LOCALES.includes(locale)) return null;
  const t = await getT();
  return (
    <aside aria-label="Beta" className="bg-gold/25 px-4 py-2 text-center text-sm text-navy">
      <strong className="mr-1 rounded bg-navy px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">Beta</strong>{" "}
      {t("beta.notice")}{" "}
      <span lang="en">This Afar translation is a first draft and may contain mistakes.</span>{" "}
      <Link href="/contact" className="font-semibold text-navy underline underline-offset-2">{t("beta.report")}</Link>
    </aside>
  );
}
