/** The database in use: NEON_DATABASE_URL once it is set (see scripts/move-database.mjs), otherwise DATABASE_URL. */
export const databaseUrl = () => process.env.NEON_DATABASE_URL?.trim() || process.env.DATABASE_URL;
