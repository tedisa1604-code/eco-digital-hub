import { sql } from "drizzle-orm";
import { db } from "@/db";
import { maybeRunDeadlineReminders } from "@/lib/reminders";

export const dynamic = "force-dynamic";
/** Uptime check for Render and monitors: 200 when the app and database answer, 503 otherwise. Reveals no settings. */
export async function GET() {
  const started = Date.now();
  try {
    await db.execute(sql`select 1`);
    maybeRunDeadlineReminders(); // background, at most hourly
    return Response.json({ status: "ok", database: "ok", ms: Date.now() - started, time: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ status: "error", database: "unavailable", time: new Date().toISOString() }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
