import { expect, test, type Page } from "@playwright/test";
import { expectNoOverflow, newPerson, signUp } from "./helpers";
// Next's development badge sits on top of the sound controls. It does not exist in production.
const hideBadge = (p: Page) => p.addInitScript(() => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none}"; document.addEventListener("DOMContentLoaded", () => document.head.append(s)); });
const clock = async (p: Page) => { const [m, s] = (await p.getByRole("timer").innerText()).replace(/\s/g, "").split(":").map(Number); return m * 60 + s; };
const together = async (a: Page, b: Page) => { const [x, y] = await Promise.all([clock(a), clock(b)]); expect(Math.abs(x - y), `clocks differ: ${x} and ${y}`).toBeLessThanOrEqual(1); return x; };
const seat = (p: Page, name: string) => p.getByRole("list", { name: "People in this room" }).getByRole("listitem").filter({ hasText: name });
async function createRoom(page: Page, name: string, link = true) {
  await page.goto("/app/study-rooms"); await page.getByRole("button", { name: "Create a room" }).click(); await page.getByLabel("Room name").fill(name);
  if (link) await page.getByLabel("Who can join").selectOption("link");
  await page.getByRole("button", { name: "Create room" }).click(); await page.waitForURL(/study-rooms\/[0-9a-f-]{36}/); await expect(page.getByRole("timer")).toBeVisible();
}

test("two people share one room", async ({ page: ada, browser }) => {
  test.setTimeout(120_000);
  await signUp(ada, "Ada Stone"); const { page: bob, context } = await newPerson(browser, "Bob Reed"); await hideBadge(ada); await hideBadge(bob);
  await createRoom(ada, "Library");
  await ada.getByRole("button", { name: "Invite" }).click(); const link = await ada.getByLabel("Room link").inputValue(); await ada.keyboard.press("Escape");

  await test.step("a late joiner sees the time that is really left", async () => {
    await ada.getByRole("button", { name: "Start focus" }).click(); await expect(ada.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
    await ada.waitForTimeout(3500);
    await bob.goto(link); await bob.getByRole("button", { name: "Join room" }).click(); await bob.waitForURL(/study-rooms\//); await expect(bob.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
    await bob.waitForTimeout(1200); expect(await together(ada, bob)).toBeLessThan(25 * 60 - 3);
    await expect(ada).toHaveTitle(/^2[34]:\d\d Focus/);
  });
  await test.step("both see each other focusing", async () => { await expect(seat(ada, "Bob Reed")).toContainText("Focusing"); await expect(seat(bob, "Ada Stone")).toContainText("Focusing"); });
  await test.step("pause and resume reach everyone", async () => {
    await bob.getByRole("button", { name: "Pause", exact: true }).click(); await expect(ada.getByRole("button", { name: "Resume" })).toBeVisible();
    const held = await together(ada, bob); await ada.waitForTimeout(2200); expect(await clock(ada)).toBe(held); expect(await clock(bob)).toBe(held);
    await ada.getByRole("button", { name: "Resume" }).click(); await expect(bob.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
    await ada.waitForTimeout(2200); expect(await together(ada, bob)).toBeLessThan(held);
  });
  await test.step("chat and focus tasks arrive live", async () => {
    await bob.getByRole("button", { name: /^Chat/ }).click(); await bob.getByLabel("Message", { exact: true }).fill("Hello from Bob 👋"); await bob.keyboard.press("Enter");
    await ada.getByRole("button", { name: /Chat, 1 new/ }).click(); await expect(ada.getByRole("log")).toContainText("Hello from Bob 👋"); await expect(bob.getByRole("log").getByText("Hello from Bob 👋")).toHaveCount(1);
    await bob.getByRole("button", { name: "Choose what to focus on" }).click(); await bob.getByLabel("New task for today").fill("Complete DSA assignment"); await bob.getByRole("button", { name: "Add" }).click();
    await expect(seat(ada, "Bob Reed")).toContainText("Complete DSA assignment");
  });
  await test.step("reactions and sound are shared", async () => {
    await bob.getByRole("button", { name: "React with 🔥" }).click(); await expect(ada.locator("main").getByText("Bob", { exact: true })).toBeVisible();
    await bob.getByLabel("Sound for everyone", { exact: true }).selectOption("ocean"); await bob.getByRole("button", { name: "Play sound for everyone" }).click();
    await expect(ada.getByLabel("Sound for everyone", { exact: true })).toHaveValue("ocean"); await expect(ada.getByRole("button", { name: "Pause sound for everyone" })).toBeVisible();
  });
  await test.step("a reload keeps everything", async () => {
    const before = await clock(ada); await ada.reload(); await expect(ada.getByRole("button", { name: "Pause", exact: true })).toBeVisible(); await ada.waitForTimeout(1200);
    const after = await together(ada, bob); expect(after).toBeLessThan(before); expect(after).toBeGreaterThan(before - 20); await expect(ada.getByRole("button", { name: "Tap to listen" })).toBeVisible();
  });
  await test.step("the owner leaving hands the room over", async () => {
    await expect(bob.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
    await ada.getByRole("button", { name: "Room menu" }).click(); await ada.getByRole("menuitem", { name: "Leave room" }).click(); await expect(ada.getByRole("alertdialog")).toContainText("Bob Reed will take over");
    await ada.getByRole("button", { name: "Leave room" }).click(); await ada.waitForURL(/study-rooms$/); await expect(seat(bob, "Ada Stone")).toHaveCount(0);
    await bob.getByRole("button", { name: "Room menu" }).click(); await expect(bob.getByRole("menuitem", { name: "Room settings" })).toBeVisible(); await expect(bob.getByRole("button", { name: "Pause", exact: true, includeHidden: true })).toBeVisible();
    await ada.goto(bob.url()); await expect(ada.getByText("You’re not in this room")).toBeVisible();
  });
  await context.close();
});

test("someone going offline shows, and the room recovers after a dropped connection", async ({ page: ada, browser }) => {
  test.setTimeout(120_000);
  const sockets: { close: () => Promise<void> }[] = [];
  await ada.routeWebSocket(/realtime/, (ws) => { ws.connectToServer(); sockets.push(ws); });
  await signUp(ada, "Ada Stone"); const { page: bob, context } = await newPerson(browser, "Bob Reed"); await createRoom(ada, "Attic");
  await ada.getByRole("button", { name: "Invite" }).click(); await bob.goto(await ada.getByLabel("Room link").inputValue()); await ada.keyboard.press("Escape");
  await bob.getByRole("button", { name: "Join room" }).click(); await expect(seat(ada, "Bob Reed")).toContainText("On break");
  for (const s of sockets.splice(0)) await s.close();
  await bob.getByRole("button", { name: "Start focus" }).click();
  await expect(ada.getByRole("button", { name: "Pause", exact: true })).toBeVisible({ timeout: 30_000 }); await together(ada, bob);
  await context.close(); await expect(seat(ada, "Bob Reed")).toContainText("Offline");
});

test("solo focus runs, survives a reload, and celebrates the end", async ({ page }) => {
  test.setTimeout(150_000);
  await signUp(page); await page.goto("/app/focus"); await page.getByRole("button", { name: "Choose what to focus on" }).click(); await page.getByLabel("New task for today").fill("Write essay"); await page.getByRole("button", { name: "Add" }).click();
  await page.getByText("Custom").click(); await page.getByRole("dialog").getByLabel("Focus").fill("1"); await page.getByRole("button", { name: "Save lengths" }).click(); await expect(page.getByRole("timer")).toHaveText(/01:00/);
  await page.getByRole("button", { name: "Start focus" }).click(); await page.waitForTimeout(3000); await page.reload(); expect(await clock(page)).toBeLessThan(59);
  await expect(page.getByText("1 MINUTE. DONE.")).toBeVisible({ timeout: 75_000 }); await expect(page.getByText("Focus session completed")).toBeVisible();
  await expect(page.getByText(/Finished “Write essay”/)).toBeVisible(); await expect(page.getByText("Today: 1 Pomodoro, 1m focused")).toBeVisible();
  await page.getByRole("button", { name: "Mark it done" }).click(); await expect(page.getByText(/Finished “Write essay”/)).toBeHidden();
});

test("rooms and focus fit a phone @mobile", async ({ page }) => {
  await signUp(page); await page.goto("/app/focus"); await expect(page.getByRole("timer")).toBeVisible(); await expectNoOverflow(page);
  await createRoom(page, "A room with quite a long name for a small phone screen"); await expectNoOverflow(page);
  await page.getByRole("button", { name: "Start focus" }).click(); await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible(); await expectNoOverflow(page);
  await page.getByRole("button", { name: "Chat" }).click(); await page.getByLabel("Message", { exact: true }).fill("Hi"); await page.getByRole("button", { name: "Send" }).click(); await expect(page.getByRole("log")).toContainText("Hi"); await expectNoOverflow(page);
});

/** Calls a database function as the person signed in on this page. */
async function call<T>(p: Page, fn: string, args: Record<string, unknown>): Promise<T> {
  const raw = (await p.context().cookies()).filter((c) => /auth-token(\.\d+)?$/.test(c.name)).sort((a, b) => a.name.localeCompare(b.name)).map((c) => decodeURIComponent(c.value)).join("");
  const { access_token } = JSON.parse(Buffer.from(raw.replace(/^base64-/, ""), "base64url").toString());
  const r = await p.request.post(`${process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321"}/rest/v1/rpc/${fn}`, { headers: { authorization: `Bearer ${access_token}`, apikey: "local-publishable-key" }, data: args });
  expect(r.ok(), `${fn}: ${await r.text()}`).toBe(true); return r.json() as Promise<T>;
}
test("a couple's room: invite a friend, change settings, remove, close", async ({ page: ada, browser }) => {
  test.setTimeout(120_000);
  const a = await signUp(ada, "Ada Stone"); const { page: bob, context, username } = await newPerson(browser, "Bob Reed");
  const id = async (p: Page, u: string) => (await call<{ id: string }[]>(p, "search_users", { q: u }))[0].id;
  await call(ada, "send_friend_request", { p_user: await id(ada, username) }); await call(bob, "send_friend_request", { p_user: await id(bob, a.username) });
  await ada.goto("/app/study-rooms"); await ada.getByRole("button", { name: "Create a room" }).click(); await ada.getByRole("button", { name: "Create room" }).click(); await expect(ada.getByText("Give the room a name.")).toBeVisible();
  await ada.getByLabel("Room name").fill("Our table"); await ada.getByLabel("Room type").selectOption("couple"); await expect(ada.getByText("just for the two of you")).toBeVisible();
  await ada.getByRole("button", { name: "Create room" }).click(); await ada.waitForURL(/study-rooms\/[0-9a-f-]{36}/);
  await ada.getByRole("button", { name: "Invite" }).click(); await expect(ada.getByText("1 of 2 seats free")).toBeVisible(); await ada.getByRole("dialog").getByRole("button", { name: "Invite", exact: true }).click(); await expect(ada.getByRole("button", { name: "Invited" })).toBeVisible(); await ada.keyboard.press("Escape");
  await bob.goto("/app/study-rooms"); await expect(bob.getByText("Ada Stone invited you")).toBeVisible(); await bob.getByRole("button", { name: "Join", exact: true }).click(); await expect(seat(ada, "Bob Reed")).toContainText("On break");
  await ada.getByRole("button", { name: "Room menu" }).click(); await ada.getByRole("menuitem", { name: "Room settings" }).click(); await ada.getByLabel("Room name").fill("Kitchen table"); await ada.getByLabel("Shared goal").fill("Finish the thesis"); await ada.getByRole("button", { name: "Save changes" }).click();
  await expect(bob.getByRole("heading", { name: "Kitchen table" })).toBeVisible(); await expect(bob.getByText("Our goal: Finish the thesis")).toBeVisible();
  await ada.getByRole("button", { name: "Room menu" }).click(); await ada.getByRole("menuitem", { name: "Room settings" }).click(); await ada.getByRole("button", { name: "Remove Bob Reed" }).click(); await ada.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(bob.getByText("You’re no longer in this room")).toBeVisible();
  await ada.getByRole("button", { name: "Close room" }).click(); await ada.getByRole("alertdialog").getByRole("button", { name: "Close room" }).click(); await ada.waitForURL(/study-rooms$/); await expect(ada.getByText("Create a room and focus together.")).toBeVisible();
  await context.close();
});
