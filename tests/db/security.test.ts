import { beforeAll, describe, expect, it } from "vitest";
import { world, type World } from "./helpers";

let w: World; let ada: string, bob: string, eve: string, task: string;
beforeAll(async () => {
  w = await world(); ada = await w.user("ada"); bob = await w.user("bob"); eve = await w.user("eve");
  await w.befriend(ada, bob);
  task = (await w.one<{ id: string }>(ada, "insert into tasks (title, description, due_date) values ('Essay', 'secret note', '2026-03-10') returning id")).id;
  await w.q(ada, "insert into tasks (title, due_date, is_private) values ('Doctor', '2026-03-10', true)");
});

describe("tasks and progress", () => {
  it("hides tasks from strangers, friends and anonymous visitors", async () => {
    for (const x of [bob, eve]) {
      expect(await w.q(x, "select * from tasks")).toEqual([]);
      expect(await w.q(x, "select * from daily_progress")).toEqual([]);
      expect(await w.q(x, "update tasks set completed = true where id = $1 returning id", [task])).toEqual([]);
      expect(await w.q(x, "delete from tasks where id = $1 returning id", [task])).toEqual([]);
    }
    await expect(w.q(null, "select * from tasks")).rejects.toThrow(/permission denied/);
  });
  it.each([
    "insert into tasks (title, user_id) values ('x', gen_random_uuid())",
    "update daily_progress set completed_tasks = 99",
    "insert into daily_progress (user_id, date) values (auth.uid(), '2026-01-01')",
    "update tasks set completed_at = now()",
    "update user_settings set closed_through = '-infinity'",
    "update user_settings set processed_through = null",
    "insert into user_achievements (user_id, achievement_id) values (auth.uid(), 'streak_365')",
    "insert into activity_events (user_id, kind, dedupe_key) values (auth.uid(), 'streak', 'x')",
    "insert into notifications (user_id, kind) values (auth.uid(), 'x')",
    "insert into friendships (sender_id, receiver_id, status) values (auth.uid(), gen_random_uuid(), 'accepted')",
    "update timers set accumulated_ms = 0", "insert into room_members (room_id, user_id) values (gen_random_uuid(), auth.uid())",
    "update challenge_members set completed_at = now()", "update profiles set onboarded_at = null",
    "select private.award(auth.uid(), 'streak_365')", "select private.summary(auth.uid())", "select private.close_days(auth.uid())",
    "select private.join_room(gen_random_uuid(), auth.uid())",
  ])("refuses: %s", async (sql) => { await expect(w.q(ada, sql)).rejects.toThrow(/permission denied|row-level security/); });
  it("rejects focusing on someone else's task", async () => {
    await expect(w.q(eve, "update user_settings set focus_task_id = $1", [task])).rejects.toThrow(/task_not_found/);
  });
});

describe("friend visibility", () => {
  type F = { tasks: { title: string }[] | null; today?: unknown } | null;
  it("shows friends only permitted fields, and strangers nothing", async () => {
    const f = await w.rpc<F>(bob, "get_friend('ada')");
    expect(f!.tasks).toEqual([{ title: "Essay", completed: false, category: "personal", priority: "medium" }]);
    expect(JSON.stringify(f)).not.toMatch(/secret note|Doctor/);
    expect(await w.rpc<F>(eve, "get_friend('ada')")).toBeNull();
  });
  it("honours the owner's sharing settings", async () => {
    await w.q(ada, "update user_settings set task_visibility = 'counts'");
    let f = await w.rpc<F>(bob, "get_friend('ada')"); expect(f!.tasks).toBeNull(); expect(f!.today).toBeTruthy();
    await w.q(ada, "update user_settings set share_progress = false");
    f = await w.rpc<F>(bob, "get_friend('ada')"); expect(f!.today).toBeUndefined();
    expect((await w.rpc<unknown[]>(bob, "get_leaderboard()")).length).toBe(1);
    await w.q(ada, "update user_settings set share_progress = true, task_visibility = 'titles'");
  });
  it("only lets the receiver accept, and blocks end everything", async () => {
    await w.rpc(eve, "send_friend_request($1)", [ada]);
    const id = (await w.one<{ id: string }>(eve, "select id from friendships")).id;
    await expect(w.rpc(eve, "respond_friend_request($1, true)", [id])).rejects.toThrow(/request_not_found/);
    await w.rpc(ada, "block_user($1)", [eve]);
    expect(await w.rpc(eve, "search_users('ada')")).toEqual([]);
    await expect(w.rpc(eve, "send_friend_request($1)", [ada])).rejects.toThrow(/user_not_found/);
  });
  it("treats wildcard characters in search literally", async () => { expect(await w.rpc(ada, "search_users('%%')")).toEqual([]); });
});

it("has RLS on every public table and no anonymous access", async () => {
  const r = await w.db.query("select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where nspname = 'public' and relkind = 'r' and not relrowsecurity and relname <> '_local_migrations'");
  expect(r.rows).toEqual([]);
  const f = await w.db.query("select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where nspname in ('public', 'private') and has_function_privilege('anon', p.oid, 'execute')");
  expect(f.rows).toEqual([]);
});
it("only accepts avatars from the owner's own storage folder", async () => {
  const set = (v: string) => w.q(bob, "update profiles set avatar_url = $1", [v]);
  for (const bad of ["https://tracker.test/p.gif", `${eve}/avatar.webp?v=1`, `${bob}/../${eve}/avatar.webp?v=1`, `${bob}/avatar.webp?v=1\n`]) await expect(set(bad)).rejects.toThrow(/profiles_avatar_path/);
  await set(`${bob}/avatar.webp?v=1766534400000`);
});
it("deletes an account cleanly", async () => {
  await w.db.query("delete from auth.users where id = $1", [ada]);
  expect((await w.db.query("select 1 from daily_progress where user_id = $1", [ada])).rows).toEqual([]);
});
