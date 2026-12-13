// Applies pending SQL migrations from ./drizzle using only runtime dependencies (no drizzle-kit needed in production).
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSL === "true" ? { rejectUnauthorized: false } : undefined });
await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
console.log("Migrations applied.");
await pool.end();
