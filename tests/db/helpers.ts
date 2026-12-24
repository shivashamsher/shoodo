import type { PGlite } from "@electric-sql/pglite";
import { asUser, openDatabase } from "../../local-backend/database";

// Migrate once per test file, then copy it: each test still gets its own clean database.
let template: ReturnType<typeof openDatabase> | undefined;

export async function world() {
  const db = (await (await (template ??= openDatabase())).clone()) as PGlite;
  let clock = "2026-03-10T12:00:00Z";
  let n = 0;
  const user = async (name: string, tz = "UTC") => {
    const r = await db.query<{ id: string }>("insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id", [`${name}${n++}@example.test`, JSON.stringify({ display_name: name, timezone: tz })]);
    const id = r.rows[0].id;
    await db.query("update public.profiles set username = $1, onboarded_at = now() where id = $2", [name, id]);
    return id;
  };
  const q = async <T = Record<string, unknown>>(uid: string | null, sql: string, params: unknown[] = []) =>
    (await asUser(db, uid, (tx) => tx.query<T>(sql, params), clock)).rows;
  const one = async <T = Record<string, unknown>>(uid: string | null, sql: string, params: unknown[] = []) => (await q<T>(uid, sql, params))[0];
  const rpc = async <T = Record<string, unknown>>(uid: string | null, call: string, params: unknown[] = []) => (await one<{ r: T }>(uid, `select public.${call} as r`, params)).r;
  const plan = async (uid: string, date: string, total: number, done: number) => {
    for (let i = 0; i < total; i++) await q(uid, "insert into public.tasks (title, due_date) values ($1, $2)", [`t${i}`, date]);
    await q(uid, "update public.tasks set completed = true where id in (select id from public.tasks where due_date = $1 and not completed limit $2)", [date, done]);
  };
  const befriend = async (a: string, b: string) => { await rpc(a, "send_friend_request($1)", [b]); await rpc(b, "send_friend_request($1)", [a]); };
  return { db, user, q, one, rpc, plan, befriend, at: (t: string) => { clock = t; }, get now() { return clock; } };
}
export type World = Awaited<ReturnType<typeof world>>;
export type Today = { day: { date: string; total: number; completed: number; pct: number; secured: boolean; perfect: boolean; needed: number; focus_seconds: number; pomodoros: number }; streak: { current: number; best: number; perfect_days: number } };
