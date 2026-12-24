import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { world, type Today } from "./helpers";

it("repairs accounts created before the tables existed, and leaves the rest alone", async () => {
  const w = await world(); const early = await w.user("early", "Asia/Kolkata"); const odd = await w.user("odd", "Not/AZone"); const fine = await w.user("fine", "Asia/Tokyo");
  await w.db.query("delete from public.profiles where id in ($1, $2)", [early, odd]);
  const repair = readFileSync("supabase/migrations/20261224000009_backfill_early_accounts.sql", "utf8");
  await w.db.exec(repair); await w.db.exec(repair); // running it twice changes nothing more

  const rows = (await w.db.query<{ id: string; username: string; display_name: string; onboarded: boolean; timezone: string }>(
    "select p.id, p.username, p.display_name, p.onboarded_at is not null as onboarded, s.timezone from public.profiles p join public.user_settings s on s.user_id = p.id")).rows;
  const by = (id: string) => rows.find((r) => r.id === id);
  expect(rows).toHaveLength(3);
  expect(by(early)).toMatchObject({ display_name: "early", onboarded: false, timezone: "Asia/Kolkata" });
  expect(by(odd)).toMatchObject({ timezone: "UTC" });
  expect(by(fine)).toMatchObject({ username: "fine", onboarded: true, timezone: "Asia/Tokyo" });
  await w.q(early, "insert into tasks (title, due_date) values ('First', '2026-03-10')");
  expect((await w.rpc<Today>(early, "get_today()")).day.total).toBe(1);
});
