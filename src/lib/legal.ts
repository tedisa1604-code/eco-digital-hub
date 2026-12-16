import { EN } from "./legal/en";
import { SUMMARIES } from "./legal/summaries";

export const LEGAL_SLUGS = ["terms", "privacy", "cookies", "community-guidelines", "freelancer-guidelines", "client-guidelines", "disputes-refunds", "payment-policy", "refund-policy", "freelancer-agreement", "client-agreement"] as const;
export type LegalSlug = (typeof LEGAL_SLUGS)[number];
export const LEGAL_UPDATED = "2026-12-16";
export const isLegalSlug = (s: string): s is LegalSlug => (LEGAL_SLUGS as readonly string[]).includes(s);
export const legalEnglish = (slug: LegalSlug) => EN[slug];
export const legalSummary = (slug: LegalSlug, locale: string) => (locale === "am" || locale === "ti" ? SUMMARIES[locale][slug] : null);
export const legalTitle = (slug: LegalSlug, locale: string) => legalSummary(slug, locale)?.title ?? EN[slug].title;

/** Splits the plain-text legal format into blocks: "## " headings, "- " bullet lists, paragraphs. */
export function legalBlocks(body: string) {
  const out: ({ k: "h"; text: string; id: string } | { k: "p"; text: string } | { k: "ul"; items: string[] })[] = [];
  for (const chunk of body.split(/\n\s*\n/)) {
    const lines = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
    let para: string[] = [], items: string[] = [];
    const flush = () => { if (para.length) out.push({ k: "p", text: para.join(" ") }); if (items.length) out.push({ k: "ul", items }); para = []; items = []; };
    for (const l of lines) {
      if (l.startsWith("## ")) { flush(); const text = l.slice(3); out.push({ k: "h", text, id: text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") }); }
      else if (l.startsWith("- ")) { if (para.length) { out.push({ k: "p", text: para.join(" ") }); para = []; } items.push(l.slice(2)); }
      else { if (items.length) { out.push({ k: "ul", items }); items = []; } para.push(l); }
    }
    flush();
  }
  return out;
}
