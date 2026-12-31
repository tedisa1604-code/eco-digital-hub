// Applies pending SQL migrations from ./drizzle using only runtime dependencies (no drizzle-kit needed in production).
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { databaseUrl } from "../src/lib/db-url.mjs";
import { moveDatabase } from "./move-database.mjs";

const pool = new pg.Pool({ connectionString: databaseUrl(), ssl: process.env.PGSSL === "true" ? { rejectUnauthorized: false } : undefined });
await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
console.log("Migrations applied.");
await pool.end();

const { DATABASE_URL: oldUrl, NEON_DATABASE_URL: newUrl } = process.env;
if (newUrl?.trim() && oldUrl && oldUrl !== newUrl.trim()) console.log("[move-database]", await moveDatabase(oldUrl, newUrl.trim()));
