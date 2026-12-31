import type { MetadataRoute } from "next";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { LEGAL_SLUGS } from "@/lib/legal";
import { LOCALES } from "@/i18n/config";
import { listPublicAgencies } from "@/lib/agencies";

export const dynamic = "force-dynamic";
export const revalidate = 3600;
const base = () => (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000").replace(/\/$/, "");
const langs = (url: string) => ({ languages: Object.fromEntries(LOCALES.map((l) => [l, l === "en" ? url : `${url}?lang=${l}`])) });

/** Public pages, open jobs, and freelancers who allow search engines. Private areas are never listed. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const b = base();
  const statics = ["", "/jobs", "/freelancers", "/services", "/categories", "/how-it-works", "/pricing", "/about", "/contact", "/trust", "/app", "/agencies", "/legal", ...LEGAL_SLUGS.map((s) => `/legal/${s}`)]
    .map((p) => ({ url: `${b}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.6, alternates: langs(`${b}${p}`) }));
  let jobs: MetadataRoute.Sitemap = [], people: MetadataRoute.Sitemap = [], agencies: MetadataRoute.Sitemap = [], cats: MetadataRoute.Sitemap = [], offers: MetadataRoute.Sitemap = [];
  try {
    const j = schema.jobs, f = schema.freelancerProfiles, u = schema.users;
    jobs = (await db.select({ id: j.id, at: j.updatedAt }).from(j).where(and(eq(j.status, "open"), eq(j.removedByAdmin, false))).orderBy(desc(j.updatedAt)).limit(5000))
      .map((r) => ({ url: `${b}/jobs/${r.id}`, lastModified: r.at, changeFrequency: "daily" as const, priority: 0.8 }));
    people = (await db.select({ id: f.userId, at: f.updatedAt }).from(f).innerJoin(u, eq(u.id, f.userId))
      .where(and(eq(f.searchVisible, true), eq(u.status, "active"), isNull(u.deletedAt))).orderBy(desc(f.updatedAt)).limit(5000))
      .map((r) => ({ url: `${b}/freelancers/${r.id}`, lastModified: r.at, changeFrequency: "weekly" as const, priority: 0.7 }));
    cats = (await db.select({ slug: schema.categories.slug }).from(schema.categories).where(eq(schema.categories.isActive, true)))
      .map((r) => ({ url: `${b}/categories/${r.slug}`, changeFrequency: "daily" as const, priority: 0.7, alternates: langs(`${b}/categories/${r.slug}`) }));
    const s = schema.services;
    offers = (await db.select({ id: s.id, at: s.updatedAt }).from(s).innerJoin(u, eq(u.id, s.freelancerId)).where(and(eq(s.isActive, true), eq(s.removedByAdmin, false), eq(u.status, "active"))).orderBy(desc(s.updatedAt)).limit(5000))
      .map((r) => ({ url: `${b}/services/${r.id}`, lastModified: r.at, changeFrequency: "weekly" as const, priority: 0.7 }));
    agencies = (await listPublicAgencies()).map((r) => ({ url: `${b}/agencies/${r.id}`, changeFrequency: "weekly" as const, priority: 0.6 }));
  } catch { /* database unavailable: still serve the static part */ }
  return [...statics, ...cats, ...jobs, ...people, ...offers, ...agencies];
}
