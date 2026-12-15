import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { and, eq, gte, lt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { clientIp } from "@/lib/auth";

export type ViewEntity = "freelancer" | "job";
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|telegrambot|whatsapp|headless|lighthouse|curl|wget|python|node-fetch|axios/i;

/** Today's date in Ethiopia (the platform's home time zone), as YYYY-MM-DD. */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Addis_Ababa" }).format(new Date());

/**
 * Count one view of a profile or job page. The owner's own visits, bots and repeat visits by the same
 * person on the same day are not counted. Never throws: a failed count must not break the page.
 */
export async function recordView(type: ViewEntity, id: string, ownerId: string | null, viewerId: string | null) {
  try {
    if (viewerId && viewerId === ownerId) return;
    const h = await headers();
    const ua = h.get("user-agent") ?? "";
    if (!ua || BOT.test(ua) || h.get("purpose") === "prefetch" || h.get("next-router-prefetch")) return;
    const day = today();
    const who = viewerId ?? `${await clientIp()}|${ua}`;
    const hash = createHash("sha256").update(`${process.env.SESSION_SECRET ?? ""}|${who}|${type}|${id}|${day}`).digest("hex");
    const fresh = await db.insert(schema.viewDedupe).values({ hash, day }).onConflictDoNothing().returning({ hash: schema.viewDedupe.hash });
    if (!fresh.length) return;
    await db.insert(schema.entityViews).values({ entityType: type, entityId: id, day, views: 1 })
      .onConflictDoUpdate({ target: [schema.entityViews.entityType, schema.entityViews.entityId, schema.entityViews.day], set: { views: sql`${schema.entityViews.views} + 1` } });
    maybeCleanup();
  } catch (e) { console.error("[views] not counted", e instanceof Error ? e.message : e); }
}

let lastCleanup = 0;
function maybeCleanup() {
  if (Date.now() - lastCleanup < 6 * 3600_000) return;
  lastCleanup = Date.now();
  const cutoff = new Date(Date.now() - 2 * 86400_000).toISOString().slice(0, 10);
  db.delete(schema.viewDedupe).where(lt(schema.viewDedupe.day, cutoff)).catch(() => {});
}

/** Daily views for the last `days` days (oldest first, zero-filled) plus the total. */
export async function viewSeries(type: ViewEntity, id: string, days = 30) {
  const end = today();
  const startDate = new Date(`${end}T00:00:00Z`); startDate.setUTCDate(startDate.getUTCDate() - (days - 1));
  const start = startDate.toISOString().slice(0, 10);
  const rows = await db.select({ day: schema.entityViews.day, views: schema.entityViews.views }).from(schema.entityViews)
    .where(and(eq(schema.entityViews.entityType, type), eq(schema.entityViews.entityId, id), gte(schema.entityViews.day, start)));
  const map = new Map(rows.map((r) => [String(r.day), r.views]));
  const series: { day: string; views: number }[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(startDate); d.setUTCDate(d.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    series.push({ day: key, views: map.get(key) ?? 0 });
  }
  const last7 = series.slice(-7).reduce((a, b) => a + b.views, 0);
  const prev7 = series.slice(-14, -7).reduce((a, b) => a + b.views, 0);
  return { series, total: series.reduce((a, b) => a + b.views, 0), last7, prev7 };
}

/** Total views per job for a client's job list. */
export async function jobViewTotals(jobIds: string[]) {
  if (!jobIds.length) return new Map<string, number>();
  const rows = await db.select({ id: schema.entityViews.entityId, n: sql<number>`sum(${schema.entityViews.views})::int` })
    .from(schema.entityViews).where(and(eq(schema.entityViews.entityType, "job"), sql`${schema.entityViews.entityId} in ${jobIds}`))
    .groupBy(schema.entityViews.entityId);
  return new Map(rows.map((r) => [r.id, r.n]));
}
