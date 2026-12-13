import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

/** Fixed-window limiter stored in Postgres so it holds across multiple app instances. */
export async function rateLimit(key: string, max: number, windowSec: number): Promise<boolean> {
  const res = await db.execute<{ count: number }>(sql`
    INSERT INTO rate_limits (key, count, window_start) VALUES (${key}, 1, now())
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSec}) THEN 1 ELSE rate_limits.count + 1 END,
      window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSec}) THEN now() ELSE rate_limits.window_start END
    RETURNING count`);
  return Number(res.rows[0]?.count ?? 0) <= max;
}
