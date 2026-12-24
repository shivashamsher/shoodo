import { PGlite, type Transaction } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

/** Opens an embedded Postgres and applies the same migrations production uses. */
export async function openDatabase(dataDir?: string) {
  const db = await PGlite.create(dataDir ? { dataDir } : {});
  const done = await db.query<{ ok: boolean }>("select to_regclass('public._local_migrations') is not null as ok");
  if (!done.rows[0].ok) {
    await db.exec(readFileSync(join(root, "local-backend/stubs.sql"), "utf8"));
    await db.exec("create table public._local_migrations (name text primary key)");
  }
  const dir = join(root, "supabase/migrations");
  for (const name of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    const seen = await db.query("select 1 from public._local_migrations where name = $1", [name]);
    if (seen.rows.length) continue;
    try {
      await db.exec(readFileSync(join(dir, name), "utf8"));
    } catch (e) {
      throw new Error(`${name}: ${(e as Error).message}`, { cause: e });
    }
    await db.query("insert into public._local_migrations values ($1)", [name]);
  }
  await db.exec("revoke all on public._local_migrations from anon, authenticated");
  return db;
}

/** Runs work with the same role and claims a real API request would have. */
export function asUser<T>(db: PGlite, userId: string | null, fn: (tx: Transaction) => Promise<T>, now?: string): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true), set_config('shoodo.now', $2, true)", [
      userId ? JSON.stringify({ sub: userId, role: "authenticated" }) : "",
      now ?? "",
    ]);
    await tx.exec(`set local role ${userId ? "authenticated" : "anon"}`);
    return fn(tx);
  }) as Promise<T>;
}
