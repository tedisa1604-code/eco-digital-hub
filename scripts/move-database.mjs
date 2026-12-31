/**
 * One-time move from the old database (DATABASE_URL) to a new one (NEON_DATABASE_URL). Runs from migrate.mjs at start-up.
 *
 * - Everything is copied in one transaction and compared row by row. Any difference cancels the move: the new database is left
 *   without data, the old one keeps working, the start fails and Render keeps the previous version of the site online.
 * - Afterwards the old database refuses writes, so nothing can be saved in the wrong place. Its data is never changed or deleted.
 *   To go back: remove NEON_DATABASE_URL, and run on the old database: ALTER ROLE <user> RESET default_transaction_read_only;
 * - A marker (move.done) in the new database makes later starts skip all this.
 */
import pg from "pg";

const q = pg.escapeIdentifier;
const BATCH = 200;
/** The direct address: pooled Neon addresses don't suit a long transaction. */
const direct = (url) => url.replace("-pooler.", ".");

const tablesOf = async (c) => (await c.query(`select c.relname as name from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind='r' order by 1`)).rows.map((r) => r.name);
const columnsOf = async (c, t) => (await c.query(`select attname as name from pg_attribute where attrelid=$1::regclass and attnum>0 and not attisdropped
  and attgenerated='' order by attname`, [`public.${q(t)}`])).rows.map((r) => r.name);
/** Row count and a fingerprint of every value in the table. */
const fingerprint = async (c, t, cols) => {
  const { rows } = await c.query(`select count(*)::int n, coalesce(md5(string_agg(h, '' order by h)), '') h from (select md5(row(${cols.map(q).join(",")})::text) h from public.${q(t)}) x`);
  return `${rows[0].n}:${rows[0].h}`;
};

export async function moveDatabase(oldUrl, newUrl) {
  const to = new pg.Client({ connectionString: direct(newUrl) });
  await to.connect();
  let from;
  try {
    if ((await to.query("select to_regclass('move.done') is not null as done")).rows[0].done) return "already moved";
    if ((await to.query("select exists(select 1 from public.users) as used")).rows[0].used) throw new Error("the new database already has accounts in it; nothing was copied");
    from = new pg.Client({ connectionString: oldUrl });
    await from.connect();
    for (const c of [from, to]) { await c.query("begin"); await c.query("set local timezone='UTC'"); await c.query("set local extra_float_digits=1"); await c.query("set local bytea_output='hex'"); }

    const tables = await tablesOf(from);
    const target = await tablesOf(to);
    if (tables.join() !== target.join()) throw new Error("the two databases don't have the same tables");
    // Nobody can write to the old database from here until the move is finished or cancelled; reading still works.
    await from.query("set local lock_timeout='30s'");
    await from.query(`lock table ${tables.map((t) => `public.${q(t)}`).join(", ")} in share mode`);

    // Tables refer to each other, so take the links off while copying; adding them back checks every one.
    const links = (await to.query(`select conrelid::regclass::text t, conname n, pg_get_constraintdef(oid) d from pg_constraint where contype='f' and connamespace='public'::regnamespace`)).rows;
    for (const l of links) await to.query(`alter table ${l.t} drop constraint ${q(l.n)}`);
    await to.query(`truncate ${tables.map((t) => `public.${q(t)}`).join(", ")}`); // only rows the migrations themselves add

    let total = 0;
    for (const t of tables) {
      const cols = await columnsOf(from, t);
      if (cols.join() !== (await columnsOf(to, t)).join()) throw new Error(`table ${t} has different columns`);
      const list = cols.map(q).join(",");
      await from.query(`declare rows_to_copy no scroll cursor for select row_to_json(x)::text j from (select ${list} from public.${q(t)}) x`);
      // Files are large, so those go a few at a time.
      const size = t === "stored_files" ? 1 : BATCH;
      for (;;) {
        const { rows } = await from.query(`fetch ${size} from rows_to_copy`);
        if (!rows.length) break;
        await to.query(`insert into public.${q(t)} (${list}) overriding system value select ${list} from json_populate_recordset(null::public.${q(t)}, $1::json)`, [`[${rows.map((r) => r.j).join(",")}]`]);
        total += rows.length;
      }
      await from.query("close rows_to_copy");
      const [a, b] = [await fingerprint(from, t, cols), await fingerprint(to, t, cols)];
      if (a !== b) throw new Error(`table ${t} did not copy exactly (${a.split(":")[0]} rows before, ${b.split(":")[0]} after)`);
    }
    for (const l of links) await to.query(`alter table ${l.t} add constraint ${q(l.n)} ${l.d}`);

    const seqs = (await from.query("select sequencename n, last_value::text v from pg_sequences where schemaname='public'")).rows;
    for (const s of seqs) if (s.v != null) await to.query("select setval($1::regclass, $2::bigint)", [`public.${q(s.n)}`, s.v]);

    await to.query("create schema move");
    await to.query("create table move.done as select now() as at, $1::int as rows_copied", [total]);
    await from.query(`alter role ${q((await from.query("select current_user u")).rows[0].u)} set default_transaction_read_only = on`);
    const kick = "select pg_terminate_backend(pid) from pg_stat_activity where usename=current_user and datname=current_database() and pid<>pg_backend_pid()";
    await to.query("commit");
    await from.query("commit");
    await from.query(kick); // the previous version of the site reconnects, now read-only, until Render switches over
    return `moved ${total} rows in ${tables.length} tables, all checked`;
  } catch (e) {
    await to.query("rollback").catch(() => {});
    await from?.query("rollback").catch(() => {});
    throw e;
  } finally {
    await to.end().catch(() => {});
    await from?.end().catch(() => {});
  }
}
