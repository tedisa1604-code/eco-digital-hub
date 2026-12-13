import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const g = globalThis as unknown as { __ecoPool?: Pool };
export const pool = g.__ecoPool ?? new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
if (process.env.NODE_ENV !== "production") g.__ecoPool = pool;
export const db = drizzle(pool, { schema });
export type DB = typeof db;
export { schema };
