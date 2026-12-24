import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { expectNoOverflow, newPerson, signUp } from "./helpers";

/** The signed-in person's own API access, taken from their browser session. Normal rules apply. */
async function api(page: Page): Promise<{ db: SupabaseClient; id: string }> {
  const parts = (await page.context().cookies()).filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name)).sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
  const raw = decodeURIComponent(parts.map((c) => c.value).join("")); const session = JSON.parse(raw.startsWith("base64-") ? Buffer.from(raw.slice(7), "base64url").toString() : raw);
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "local-publishable-key", { global: { headers: { Authorization: `Bearer ${session.access_token}` } }, auth: { persistSession: false } });
  return { db, id: session.user.id };
}
async function plan(page: Page, total: number, done: number) {
  const { db } = await api(page); const today = (await db.rpc("get_today")).data.day.date as string;
  const { error } = await db.from("tasks").insert(Array.from({ length: total }, (_, i) => ({ title: `Task ${i + 1}`, due_date: today }))); expect(error).toBeNull();
  const { data } = await db.from("tasks").select("id").eq("completed", false).limit(done);
  for (const t of data!) expect((await db.from("tasks").update({ completed: true }).eq("id", t.id)).error).toBeNull();
}
async function befriend(a: Page, b: Page) {
  const [x, y] = [await api(a), await api(b)];
  expect((await x.db.rpc("send_friend_request", { p_user: y.id })).error).toBeNull(); expect((await y.db.rpc("send_friend_request", { p_user: x.id })).error).toBeNull();
}

test("progress reflects completed tasks", async ({ page }) => {
  await signUp(page, "Ada"); await page.goto("/app/progress");
  await expect(page.getByText("Your progress starts with a plan")).toBeVisible();
  await plan(page, 4, 3); await page.reload();
  await expect(page.getByTestId("completion-rate")).toHaveText("75%");
  const number = (label: string) => page.locator("dl > div", { hasText: label });
  await expect(number("Tasks completed")).toContainText("3 of 4"); await expect(number("Days secured")).toContainText("1 of 1"); await expect(number("Current streak")).toContainText("1 day");
  const bar = page.getByRole("group", { name: /^Completion by day/ }).getByRole("button", { name: /75%, 3 of 4 tasks. Secured/ }); await bar.focus();
  await expect(page.getByText("3 of 4 tasks", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape"); await expect(page.getByText("3 of 4 tasks", { exact: true })).toBeHidden();
  await expect(page.getByRole("group", { name: /^Every day/ }).getByRole("button").last()).toHaveAccessibleName(/75%, 3 of 4 tasks/);
  await page.getByRole("button", { name: "Show table" }).last().click(); await expect(page.getByRole("table", { name: "Last 26 weeks" })).toContainText("3 of 4");
  await page.getByRole("radio", { name: "Today" }).check({ force: true }); await expect(page.getByText("Streak secured!")).toBeVisible();
  await page.reload(); await expect(page.getByRole("radio", { name: "Today" })).toBeChecked();
  await page.goto("/app/achievements"); await expect(page.getByRole("listitem").filter({ hasText: "One week strong" })).toContainText("1 of 7 days");
  await expect(page.getByRole("listitem").filter({ hasText: "Century" })).toContainText("3 of 100 tasks");
});

test("friends share a challenge", async ({ page, browser }) => {
  await signUp(page, "Ada"); const bob = await newPerson(browser, "Bob"); await befriend(page, bob.page);
  await page.goto("/app/challenges"); await expect(page.getByText("Take one on together")).toBeVisible();
  await page.getByRole("button", { name: "New challenge" }).click(); const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Days to secure").fill("9"); await dialog.getByRole("button", { name: "Start challenge" }).click(); await expect(dialog.getByText("You can't secure more days")).toBeVisible();
  await dialog.getByRole("button", { name: "100 tasks" }).click(); await dialog.getByLabel("Name").fill("Two each"); await dialog.getByLabel("Tasks each").fill("2"); await dialog.getByRole("button", { name: "Start challenge" }).click();
  await expect(dialog).toBeHidden(); await expect(page.getByRole("article", { name: "Two each" })).toContainText("0 of 2 tasks");
  await bob.page.goto("/app/challenges"); const his = bob.page.getByRole("article", { name: "Two each" });
  await expect(his).toContainText("Started by Ada"); await his.getByRole("button", { name: "Join challenge" }).click(); await expect(his.getByRole("button", { name: "Leave" })).toBeVisible();
  await plan(bob.page, 3, 2); await page.reload(); const hers = page.getByRole("article", { name: "Two each" });
  await expect(hers).toContainText("2 of 4 tasks"); await expect(hers.getByRole("listitem").filter({ hasText: "Bob" })).toContainText("Finished: 2 of 2 tasks");
  await his.getByRole("button", { name: "Leave" }).click(); await bob.page.getByRole("button", { name: "Leave challenge" }).click(); await expect(his.getByRole("button", { name: "Join challenge" })).toBeVisible();
  await bob.context.close();
});

test("notifications arrive, are marked read, and can be dismissed", async ({ page, browser }) => {
  await signUp(page, "Ada"); await page.goto("/app/notifications"); await expect(page.getByText("You're all caught up.")).toBeVisible();
  const bob = await newPerson(browser, "Bob"); const me = await api(page); await (await api(bob.page)).db.rpc("send_friend_request", { p_user: me.id }); await plan(page, 1, 1);
  await page.goto("/app/progress"); const link = page.getByRole("link", { name: /^Notifications/ }).first(); await expect(link).toContainText("3"); await link.click();
  const fresh = page.getByRole("region", { name: "New" }); await expect(fresh.getByRole("listitem")).toHaveCount(3); await expect(fresh).toContainText("Bob wants to be friends."); await expect(fresh).toContainText("Streak secured.");
  await expect(link).not.toContainText("3"); await expect(fresh.getByRole("listitem")).toHaveCount(3);
  await fresh.getByRole("listitem").filter({ hasText: "Bob" }).getByRole("button", { name: "Dismiss" }).click(); await expect(page.getByText("wants to be friends")).toBeHidden();
  await page.reload(); await expect(page.getByRole("region", { name: "Earlier" }).getByRole("listitem")).toHaveCount(2); await expect(page.getByRole("region", { name: "New" })).toBeHidden();
  await bob.context.close();
});

test("older notifications load on request", async ({ page, browser }) => {
  await signUp(page, "Ada"); const bob = await newPerson(browser, "Bob"); await befriend(page, bob.page); const me = await api(page); const { db } = await api(bob.page);
  for (let i = 0; i < 20; i++) {
    const { data: room } = await db.rpc("create_room", { p_name: `Room ${i}`, p_description: "", p_type: "study", p_visibility: "private", p_max: 4, p_goal: "" });
    expect((await db.rpc("invite_to_room", { p_room: room, p_user: me.id })).error).toBeNull();
  }
  for (let i = 0; i < 10; i++) expect((await db.rpc("create_challenge", { p_name: `Goal ${i}`, p_kind: "tasks", p_target: 5, p_days: 7 })).error).toBeNull();
  await plan(page, 1, 1);
  // 20 invites, 10 challenges, the accepted request, a secured streak and a perfect day.
  await page.goto("/app/notifications"); const items = page.locator("main li"); await expect(items).toHaveCount(30);
  await page.getByRole("button", { name: "Show more" }).click(); await expect(items).toHaveCount(33); await expect(page.getByRole("button", { name: "Show more" })).toBeHidden();
  await bob.context.close();
});

test("fits a phone @mobile", async ({ page }) => {
  await signUp(page, "Ada"); await plan(page, 5, 4); const { db } = await api(page); await db.rpc("create_challenge", { p_name: "A challenge with quite a long name to wrap", p_kind: "focus_minutes", p_target: 600, p_days: 14 });
  for (const path of ["progress", "progress?range=month", "challenges", "achievements", "notifications"]) { await page.goto(`/app/${path}`); await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); await expectNoOverflow(page); }
  await page.goto("/app/progress"); const days = page.getByRole("group", { name: /^Every day/ }).getByRole("button"); const width = page.viewportSize()!.width;
  // The heatmap is wider than the phone, scrolls on its own, and opens on the most recent days.
  const [first, last] = [(await days.first().boundingBox())!, (await days.last().boundingBox())!]; expect(first.x).toBeLessThan(0); expect(last.x + last.width).toBeLessThanOrEqual(width); expect(last.x).toBeGreaterThan(width / 2);
});
