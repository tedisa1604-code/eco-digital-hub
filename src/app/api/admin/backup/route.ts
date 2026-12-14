import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import { is } from "drizzle-orm";
import { PgTable as PgTableClass } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { handler, requireUser } from "@/lib/api";
import { audit } from "@/lib/audit";

/** Tables left out: short-lived security data, and uploaded files (too large; they are listed by key). */
const SKIP = new Set(["sessions", "auth_tokens", "rate_limits", "stored_files"]);
/** Columns never written to a backup file. Restored accounts set a new password with "Forgot password". */
const SECRET = new Set(["password_hash", "token_hash"]);

/** Admin-only JSON snapshot of the database, for keeping a copy off Render. */
export const GET = handler(async () => {
  const admin = await requireUser({ roles: ["admin"] });
  const out: Record<string, unknown[]> = {};
  for (const v of Object.values(schema)) {
    if (!is(v, PgTableClass)) continue;
    const cfg = getTableConfig(v as PgTable);
    if (SKIP.has(cfg.name)) continue;
    const rows = await db.select().from(v as PgTable);
    const drop = cfg.columns.filter((c) => SECRET.has(c.name)).map((c) => Object.entries(v as object).find(([, col]) => col === c)?.[0]).filter(Boolean) as string[];
    out[cfg.name] = drop.length ? rows.map((r) => { const x = { ...(r as Record<string, unknown>) }; for (const k of drop) delete x[k]; return x; }) : rows;
  }
  await audit(admin.id, "admin.backup_downloaded", "database", undefined, { tables: Object.keys(out).length });
  const body = JSON.stringify({ app: "eco-digital-hub", createdAt: new Date().toISOString(), note: "Passwords and session data are not included.", tables: out }, null, 1);
  return new Response(body, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store",
    "Content-Disposition": `attachment; filename="eco-digital-hub-backup-${new Date().toISOString().slice(0, 10)}.json"` } });
});
