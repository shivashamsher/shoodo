import { beforeEach, describe, expect, it } from "vitest";
import { world, type Today, type World } from "./helpers";

let w: World; let u: string;
const today = () => w.rpc<Today>(u, "get_today()");
beforeEach(async () => { w = await world(); u = await w.user("ada"); });

describe("a single day", () => {
  it.each([[0, 0, 0, false, 0], [1, 1, 100, true, 0], [10, 6, 60, false, 2], [10, 7, 70, false, 1], [10, 8, 80, true, 0], [10, 10, 100, true, 0], [4, 3, 75, true, 0], [3, 2, 66, false, 1]])(
    "%i tasks, %i done", async (total, done, pct, secured, needed) => {
      await w.plan(u, "2026-03-10", total, done);
      const t = await today();
      expect(t.day).toMatchObject({ total, completed: done, pct, secured, needed, perfect: total > 0 && total === done });
      expect(t.streak.current).toBe(secured ? 1 : 0);
    });
  it("stays live until midnight and never double counts", async () => {
    await w.plan(u, "2026-03-10", 1, 1);
    for (let i = 0; i < 4; i++) expect((await today()).streak.current).toBe(1);
    await w.q(u, "update tasks set completed = false"); expect((await today()).streak.current).toBe(0);
    await w.q(u, "update tasks set completed = true"); expect((await today()).streak.current).toBe(1);
    await w.plan(u, "2026-03-10", 3, 0); expect((await today()).day.secured).toBe(false);
  });
  it("applies a new threshold from today only", async () => {
    await w.plan(u, "2026-03-10", 4, 3);
    w.at("2026-03-11T12:00:00Z"); await w.plan(u, "2026-03-11", 4, 3);
    await w.q(u, "update user_settings set streak_threshold = 100");
    const t = await today();
    expect(t.day.secured).toBe(false); expect(t.streak.current).toBe(1);
  });
});

describe("across days", () => {
  const go = async (d: string, total: number, done: number) => { w.at(`${d}T12:00:00Z`); await w.plan(u, d, total, done); };
  it("counts consecutive days and keeps yesterday's streak while today is open", async () => {
    await go("2026-03-10", 1, 1); await go("2026-03-11", 1, 1); await go("2026-03-12", 2, 0);
    expect((await today()).streak).toMatchObject({ current: 2, best: 2 });
    w.at("2026-03-13T00:01:00Z"); expect((await today()).streak).toMatchObject({ current: 0, best: 2 });
  });
  it("pauses for two empty days and ends on the third", async () => {
    await go("2026-03-10", 1, 1);
    w.at("2026-03-13T12:00:00Z"); expect((await today()).streak.current).toBe(1);
    w.at("2026-03-14T00:01:00Z"); expect((await today()).streak.current).toBe(0);
    await w.plan(u, "2026-03-14", 1, 1); expect((await today()).streak).toMatchObject({ current: 1, best: 1 });
  });
  it("resumes across a two-day gap", async () => {
    await go("2026-03-10", 1, 1); await go("2026-03-13", 1, 1);
    expect((await today()).streak.current).toBe(2);
  });
  it("freezes past days", async () => {
    await go("2026-03-10", 4, 1); w.at("2026-03-11T12:00:00Z");
    await w.q(u, "update tasks set completed = true where due_date = '2026-03-10'");
    await w.q(u, "delete from tasks where due_date = '2026-03-10'");
    await w.plan(u, "2026-03-09", 1, 1);
    const rows = await w.q(u, "select date::text, total_tasks, completed_tasks from daily_progress");
    expect(rows).toEqual([{ date: "2026-03-10", total_tasks: 4, completed_tasks: 1 }]);
  });
  it("moving an overdue task to today counts today, not yesterday", async () => {
    await go("2026-03-10", 2, 1); w.at("2026-03-11T12:00:00Z");
    await w.q(u, "update tasks set due_date = '2026-03-11', completed = true where not completed");
    expect((await today())).toMatchObject({ day: { total: 1, completed: 1 }, streak: { current: 1 } });
  });
});

describe("timezones", () => {
  it("uses the user's midnight, not UTC", async () => {
    const k = await w.user("kiri", "Asia/Kolkata");
    w.at("2026-03-10T18:29:00Z"); expect((await w.rpc<Today>(k, "get_today()")).day.date).toBe("2026-03-10");
    w.at("2026-03-10T18:31:00Z"); expect((await w.rpc<Today>(k, "get_today()")).day.date).toBe("2026-03-11");
  });
  it("never reopens a closed day when travelling west", async () => {
    await w.q(u, "update user_settings set timezone = 'Pacific/Auckland'");
    w.at("2026-03-10T12:00:00Z"); expect((await today()).day.date).toBe("2026-03-11");
    await w.plan(u, "2026-03-11", 1, 1);
    await w.q(u, "update user_settings set timezone = 'America/Los_Angeles'");
    expect((await today())).toMatchObject({ day: { date: "2026-03-11", completed: 1 }, streak: { current: 1 } });
    w.at("2026-03-12T08:00:00Z"); expect((await today()).day.date).toBe("2026-03-12");
  });
  it("rejects unknown timezones", async () => {
    await expect(w.q(u, "update user_settings set timezone = 'Mars/Base'")).rejects.toThrow(/invalid_timezone/);
  });
});

it("awards streak achievements once, after the day has closed", async () => {
  for (let d = 10; d <= 16; d++) { w.at(`2026-03-${d}T12:00:00Z`); await w.plan(u, `2026-03-${d}`, 1, 1); }
  await today(); expect((await w.q(u, "select 1 from user_achievements where achievement_id = 'streak_7'")).length).toBe(0);
  w.at("2026-03-17T01:00:00Z"); await today(); await today();
  const a = await w.q<{ achievement_id: string }>(u, "select achievement_id from user_achievements order by 1");
  expect(a.map((x) => x.achievement_id)).toEqual(["perfect_day", "perfect_week", "streak_7"]);
  expect((await w.q(u, "select 1 from activity_events where kind = 'streak'")).length).toBe(1);
});
it("sends one evening warning when the streak is at risk", async () => {
  await w.plan(u, "2026-03-10", 2, 0);
  for (const t of ["19:00", "20:15", "21:00"]) { await w.db.query("select set_config('shoodo.now', $1, false)", [`2026-03-10T${t}:00Z`]); await w.db.query("select private.daily_maintenance()"); }
  await w.db.query("select set_config('shoodo.now', '', false)");
  expect((await w.q(u, "select 1 from notifications where kind = 'streak_warning'")).length).toBe(1);
});
