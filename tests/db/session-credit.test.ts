import { expect, it } from "vitest";
import { world, type Today } from "./helpers";
it("credits people already in the room with the whole session, and late joiners from when they arrived", async () => {
  const w = await world(); const [ada, bob, cat] = [await w.user("ada"), await w.user("bob"), await w.user("cat")]; const at = (t: string) => w.at(`2026-03-10T${t}Z`);
  const room = await w.rpc<string>(ada, "create_room('Library', '', 'study', 'link', 4, '')");
  const code = (await w.db.query<{ c: string }>("select invite_code c from study_rooms")).rows[0].c; for (const u of [bob, cat]) await w.rpc(u, "join_by_code($1)", [code]);
  const id = (await w.rpc<{ timer: { id: string } }>(ada, "get_room($1)", [room])).timer.id; const here = (u: string) => w.rpc(u, "timer_checkin($1)", [id]);
  at("12:00:00.000"); await w.rpc(ada, "timer_command($1, 'start', 0)", [id]); at("12:00:00.700"); await here(bob); at("12:00:16.000"); await here(cat);
  for (let m = 4; m < 25; m += 4) { at(`12:${String(m).padStart(2, "0")}:00`); for (const u of [ada, bob, cat]) await here(u); }
  at("12:25:00.400"); await here(bob);
  const secs = async (u: string) => (await w.rpc<Today>(u, "get_today()")).day.focus_seconds;
  expect([await secs(ada), await secs(bob), await secs(cat)]).toEqual([1500, 1500, 1484]);
});
