import { beforeEach, describe, expect, it } from "vitest";
import { world, type Today, type World } from "./helpers";

type Timer = { id: string; status: string; session_type: string; duration_s: number; started_at_ms: number; accumulated_ms: number; revision: number; server_now_ms: number; last_completed_id: string | null };
type Room = { id: string; owner_id: string; members: { id: string; role: string }[]; timer: Timer; stats: { sessions_today: number }; music: { playing: boolean; position_ms: number } };
let w: World; let ada: string, bob: string, cat: string, eve: string, room: string;
const at = (hms: string) => w.at(`2026-03-10T${hms}Z`);
const get = (u: string) => w.rpc<Room>(u, "get_room($1)", [room]);
const cmd = async (u: string, a: string, rev?: number) => { const t = (await get(u)).timer; return w.rpc<Timer>(u, "timer_command($1, $2, $3)", [t.id, a, rev ?? t.revision]); };
const checkin = async (u: string) => w.rpc<Timer>(u, "timer_checkin($1)", [(await get(u)).timer.id]);
const left = (t: Timer) => t.duration_s * 1000 - t.accumulated_ms - (t.status === "running" ? t.server_now_ms - t.started_at_ms : 0);
const code = async () => (await w.db.query<{ invite_code: string }>("select invite_code from study_rooms where id = $1", [room])).rows[0].invite_code;
beforeEach(async () => {
  w = await world(); [ada, bob, cat, eve] = [await w.user("ada"), await w.user("bob"), await w.user("cat"), await w.user("eve")];
  room = await w.rpc<string>(ada, "create_room('Library', '', 'study', 'link', 4, '')");
  const c = await code(); at("12:00:01"); await w.rpc(bob, "join_by_code($1)", [c]); at("12:00:02"); await w.rpc(cat, "join_by_code($1)", [c]); at("12:01:00");
});

describe("shared timer", () => {
  it("shows a late joiner the right time, and pause and resume for everyone", async () => {
    await cmd(ada, "start"); at("12:05:00");
    expect(left(await checkin(bob))).toBe(21 * 60000);
    await cmd(bob, "pause"); at("12:20:00"); expect(left((await get(ada)).timer)).toBe(21 * 60000);
    await cmd(ada, "resume"); at("12:21:00"); expect(left((await get(cat)).timer)).toBe(20 * 60000);
  });
  it("ignores a stale click", async () => {
    const t = await cmd(ada, "start"); await cmd(ada, "pause");
    const r = await cmd(bob, "pause", t.revision); expect(r.status).toBe("paused"); expect(r.revision).toBe(t.revision + 1);
  });
  it("credits each person for time present and records completion once", async () => {
    await cmd(ada, "start");
    for (let m = 3; m < 26; m += 2) { at(`12:${String(m).padStart(2, "0")}:00`); await checkin(ada); if (m >= 5) await checkin(bob); if (m === 3) await checkin(cat); }
    at("12:26:01"); await checkin(ada); await checkin(bob); await checkin(bob);
    const day = async (u: string) => (await w.rpc<Today>(u, "get_today()")).day;
    expect(await day(ada)).toMatchObject({ focus_seconds: 1500, pomodoros: 1 });
    expect(await day(bob)).toMatchObject({ focus_seconds: 21 * 60, pomodoros: 1 });
    expect(await day(cat)).toMatchObject({ focus_seconds: 0, pomodoros: 0 });
    const r = await get(ada); expect(r.stats.sessions_today).toBe(1); expect(r.timer).toMatchObject({ status: "idle", session_type: "short_break" });
  });
  it("cannot be completed early and settles at the right moment when nobody was watching", async () => {
    await cmd(ada, "start"); at("12:10:00"); expect((await checkin(ada)).status).toBe("running");
    at("15:00:00"); expect((await get(ada)).timer.status).toBe("idle");
    const s = await w.one<{ e: string }>(ada, "select to_char(ended_at at time zone 'UTC', 'HH24:MI') e from focus_sessions"); expect(s.e).toBe("12:26");
  });
  it("gives a solo session full credit", async () => {
    const t = await w.rpc<Timer>(eve, "get_my_timer()"); await w.rpc(eve, "timer_command($1, 'start', 0)", [t.id]);
    at("12:26:30"); await w.rpc(eve, "get_my_timer()");
    expect((await w.rpc<Today>(eve, "get_today()")).day).toMatchObject({ focus_seconds: 1500, pomodoros: 1 });
    await expect(w.rpc(ada, "timer_command($1, 'start', 1)", [t.id])).rejects.toThrow(/not_allowed/);
  });
});

describe("access", () => {
  it("keeps outsiders out of everything", async () => {
    expect(await get(eve)).toBeNull();
    for (const t of ["study_rooms", "room_members", "timers", "room_messages", "room_music"]) expect(await w.q(eve, `select * from ${t}`)).toEqual([]);
    await expect(w.rpc(eve, "send_message($1, 'hi')", [room])).rejects.toThrow(/not_allowed/);
    await expect(w.rpc(eve, "set_room_music($1, 'rain', true)", [room])).rejects.toThrow(/not_allowed/);
    await expect(w.rpc(bob, "archive_room($1)", [room])).rejects.toThrow(/not_allowed/);
    await expect(w.rpc(bob, "remove_room_member($1, $2)", [room, ada])).rejects.toThrow(/not_allowed/);
  });
  it("limits realtime topics to members, and server topics to receive-only", async () => {
    const send = (u: string, topic: string) => w.q(u, "with s as (select set_config('realtime.topic', $1, true)) insert into realtime.messages (topic) select $1 from s", [topic]);
    await send(bob, `live:${room}`);
    await expect(send(bob, `room:${room}`)).rejects.toThrow(/row-level security/);
    await expect(send(eve, `live:${room}`)).rejects.toThrow(/row-level security/);
  });
  it("enforces capacity and retires links", async () => {
    const c = await code(); const dan = await w.user("dan");
    await w.rpc(dan, "join_by_code($1)", [c]); await expect(w.rpc(eve, "join_by_code($1)", [c])).rejects.toThrow(/room_full/);
    await w.rpc(dan, "leave_room($1)", [room]); await w.rpc(ada, "update_room($1, 'Library', '', 'private', '')", [room]);
    await expect(w.rpc(eve, "join_by_code($1)", [c])).rejects.toThrow(/room_not_found/);
    await expect(w.rpc(bob, "invite_to_room($1, $2)", [room, eve])).rejects.toThrow(/not_allowed/);
  });
  it("invites friends directly", async () => {
    await w.befriend(ada, eve); await w.rpc(ada, "invite_to_room($1, $2)", [room, eve]);
    await w.rpc(eve, "respond_room_invite($1, true)", [room]); expect((await get(eve)).members.length).toBe(4);
  });
  it("rate limits chat", async () => {
    for (let i = 0; i < 8; i++) await w.rpc(bob, "send_message($1, 'hi')", [room]);
    await expect(w.rpc(bob, "send_message($1, 'hi')", [room])).rejects.toThrow(/slow_down/);
    expect((await w.rpc<unknown[]>(ada, "get_messages($1)", [room])).length).toBe(8);
  });
});

describe("ownership", () => {
  it("passes to the longest-standing member, then archives when empty", async () => {
    await w.rpc(ada, "leave_room($1)", [room]);
    const r = await get(bob); expect(r.owner_id).toBe(bob); expect(r.members.map((m) => m.role)).toEqual(["owner", "member"]);
    await w.rpc(bob, "leave_room($1)", [room]); await w.rpc(cat, "leave_room($1)", [room]);
    expect((await w.db.query("select 1 from study_rooms where archived_at is not null")).rows.length).toBe(1);
  });
  it("survives the owner deleting their account", async () => {
    await w.db.query("delete from auth.users where id = $1", [ada]); expect((await get(bob)).owner_id).toBe(bob);
  });
});

it("hides a focus task's title from the room when its owner does not share titles", async () => {
  type M = { members: { id: string; focus_task: string | null }[] };
  const seen = async (u: string) => (await w.rpc<M>(u, "get_room($1)", [room])).members.find((m) => m.id === ada)!.focus_task;
  await w.q(ada, "insert into tasks (title, due_date) values ('Essay', '2026-03-10')");
  await w.q(ada, "update user_settings set focus_task_id = (select id from tasks limit 1)");
  expect(await seen(bob)).toBe("Essay");
  await w.q(ada, "update user_settings set task_visibility = 'counts'"); expect(await seen(bob)).toBe("Private task"); expect(await seen(ada)).toBe("Essay");
  await w.q(ada, "update user_settings set task_visibility = 'titles'"); await w.q(ada, "update tasks set is_private = true"); expect(await seen(bob)).toBe("Private task");
});
it("keeps music position across pause", async () => {
  await w.rpc(ada, "set_room_music($1, 'rain', true)", [room]); at("12:02:00");
  expect(await w.rpc(bob, "set_room_music($1, 'rain', false)", [room])).toMatchObject({ playing: false, position_ms: 60000 });
});
it("tracks challenges from real progress", async () => {
  await w.befriend(ada, bob);
  const c = await w.rpc<string>(ada, "create_challenge('Two', 'tasks', 2, 7)");
  await w.rpc(bob, "join_challenge($1)", [c]); await expect(w.rpc(eve, "join_challenge($1)", [c])).rejects.toThrow(/not_allowed/);
  await w.plan(bob, "2026-03-10", 2, 2);
  const [x] = await w.rpc<{ members: { id: string; progress: number; completed: boolean }[] }[]>(ada, "get_challenges()");
  expect(x.members.find((m) => m.id === bob)).toMatchObject({ progress: 2, completed: true });
  expect((await w.q(bob, "select 1 from user_achievements where achievement_id = 'first_challenge'")).length).toBe(1);
});
