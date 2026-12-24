import { expect, test, type Page } from "@playwright/test";
import { expectNoOverflow, newPerson, signUp } from "./helpers";

/** Adds tasks as the signed-in person through the same API the app uses. */
async function addTasks(page: Page, tasks: Record<string, unknown>[]) {
  const cookies = await page.context().cookies();
  const raw = cookies.filter((c) => /auth-token(\.\d+)?$/.test(c.name)).sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true })).map((c) => decodeURIComponent(c.value)).join("");
  const session = JSON.parse(raw.startsWith("base64-") ? Buffer.from(raw.slice(7), "base64url").toString() : raw) as { access_token: string };
  const api = (path: string, data: unknown) => page.request.post(`${process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321"}/rest/v1/${path}`, { data, headers: { authorization: `Bearer ${session.access_token}` } });
  const { day } = (await (await api("rpc/get_today", {})).json()) as { day: { date: string } };
  for (const t of tasks) expect((await api("tasks", { due_date: day.date, ...t })).ok()).toBeTruthy();
}

test("two people become friends and see only what each shares", async ({ page, browser }) => {
  const ada = await signUp(page, "Ada Quill");
  await addTasks(page, [
    { title: "Outline the essay", description: "secret note about the essay", category: "study", priority: "high" },
    { title: "Call the doctor", is_private: true },
  ]);
  const bo = await newPerson(browser, "Bo Marsh");

  // Bo finds Ada and asks
  await bo.page.goto("/app/friends");
  await expect(bo.page.getByText("Productivity is better together.")).toBeVisible();
  await bo.page.getByRole("button", { name: "Find friends" }).click();
  await expect(bo.page.getByRole("searchbox")).toBeFocused();
  await bo.page.keyboard.type(ada.username);
  await bo.page.getByRole("button", { name: "Add Ada Quill as a friend" }).click();
  await expect(bo.page.getByRole("button", { name: "Cancel request to Ada Quill" }).first()).toBeVisible();

  // Nothing is visible before Ada accepts
  await bo.page.goto(`/app/friends/${ada.username}`);
  await expect(bo.page.getByText("This profile isn't available")).toBeVisible();

  await page.goto("/app/friends");
  await page.getByRole("button", { name: "Accept Bo Marsh's request" }).click();
  await expect(page.getByRole("link", { name: "Bo Marsh" })).toBeVisible();

  // Friends see titles, never notes or private tasks
  await bo.page.goto("/app/friends");
  await bo.page.getByRole("link", { name: "Ada Quill" }).click();
  await expect(bo.page.getByRole("heading", { name: "Ada Quill" })).toBeVisible();
  await expect(bo.page.getByText("Outline the essay")).toBeVisible();
  await expect(bo.page.getByText("Study · High priority")).toBeVisible();
  await expect(bo.page.getByText("1 private task")).toBeVisible();
  const html = await bo.page.content();
  expect(html).not.toContain("secret note"); expect(html).not.toContain("doctor");

  // Both are on the leaderboard, and it sorts
  await bo.page.goto("/app/leaderboard");
  await expect(bo.page.getByRole("row", { name: /Ada Quill/ })).toBeVisible();
  await expect(bo.page.getByRole("row", { name: /Bo Marsh.*You/ })).toBeVisible();
  await bo.page.getByRole("button", { name: "Focus time" }).click();
  await expect(bo.page.getByRole("columnheader", { name: "Focus time" })).toHaveAttribute("aria-sort", "descending");

  // Ada narrows what she shares, and it takes effect for Bo
  await page.goto("/app/settings");
  await page.getByRole("radio", { name: "Totals only" }).check();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await bo.page.goto(`/app/friends/${ada.username}`);
  await expect(bo.page.getByText("Ada Quill shares totals, not task titles.")).toBeVisible();
  expect(await bo.page.content()).not.toContain("Outline the essay");
  await page.getByRole("switch", { name: "Share my progress" }).click();
  await expect(page.getByText("Hidden while you're not sharing progress.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("switch", { name: "Share my progress" })).not.toBeChecked();
  await bo.page.reload();
  await expect(bo.page.getByText("Ada Quill keeps their progress private")).toBeVisible();

  // Blocking ends it for both, and Ada can no longer be found
  await page.goto("/app/friends");
  await page.getByRole("button", { name: "Options for Bo Marsh" }).click();
  await page.getByRole("menuitem", { name: "Block" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Block Bo Marsh" }).click();
  await expect(page.getByText("Blocked people (1)")).toBeVisible();
  await bo.page.goto("/app/friends");
  await bo.page.getByRole("searchbox").fill(ada.username);
  await expect(bo.page.getByText(/No one matches/)).toBeVisible();
  await bo.context.close();
});

test("a request can be declined and a friend removed", async ({ page, browser }) => {
  const ada = await signUp(page, "Ada Quill"); const bo = await newPerson(browser, "Bo Marsh");
  const ask = async () => { await bo.page.goto("/app/friends"); await bo.page.getByRole("searchbox").fill(`@${ada.username}`); await bo.page.getByRole("button", { name: "Add Ada Quill as a friend" }).click(); await expect(bo.page.getByText("Request sent")).toBeVisible(); };
  await ask(); await page.goto("/app/friends");
  await page.getByRole("button", { name: "Decline Bo Marsh's request" }).click();
  await expect(page.getByText("Bo Marsh")).toHaveCount(0);
  await ask(); await page.reload();
  await page.getByRole("button", { name: "Accept Bo Marsh's request" }).click();
  await page.getByRole("link", { name: "Bo Marsh" }).click();
  await page.waitForURL(/\/app\/friends\/t_/); // the list has the same menu, so wait for the profile
  await page.getByRole("button", { name: "Options for Bo Marsh" }).click();
  await page.getByRole("menuitem", { name: "Remove friend" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove friend" }).click();
  await page.waitForURL(/\/app\/friends$/);
  await expect(page.getByText("Productivity is better together.")).toBeVisible();
  await bo.context.close();
});

test("settings and profile persist", async ({ page }) => {
  const me = await signUp(page, "Ada Quill"); const username = `${me.username}x`;
  // Resolves once the server has answered this change, so the reload below never races a save.
  const saved = async (change: () => Promise<unknown>) => { const done = page.waitForResponse((x) => x.request().method() === "POST" && x.url().endsWith("/app/settings")); await change(); await (await done).finished(); };
  await page.goto("/app/settings");
  await page.getByLabel("Username").fill("no"); await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Use 3 to 20 letters, numbers or underscores.")).toBeVisible();
  await page.getByLabel("Username").fill(username); await page.getByLabel("Bio").fill("Two essays and a thesis.");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved")).toBeVisible();
  await saved(() => page.getByRole("radio", { name: "90%" }).check());
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await saved(() => page.getByLabel("Timezone").selectOption("Asia/Tokyo")); await saved(() => page.getByRole("switch", { name: "Challenges" }).click());
  await page.getByLabel("Focus minutes").fill("50"); await saved(() => page.getByLabel("Focus minutes").press("Enter"));
  await saved(() => page.getByLabel("Room type").selectOption("couple")); await expect(page.getByText("Couple rooms are always for two.")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark"); // dark brown is the default
  await page.getByRole("radio", { name: "Light" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByLabel("Username")).toHaveValue(username);
  await expect(page.getByRole("radio", { name: "90%" })).toBeChecked();
  await expect(page.getByLabel("Timezone")).toHaveValue("Asia/Tokyo");
  await expect(page.getByRole("switch", { name: "Challenges" })).not.toBeChecked();
  await expect(page.getByLabel("Focus minutes")).toHaveValue("50");
  await expect(page.getByLabel("Room type")).toHaveValue("couple");
  await page.goto("/app/profile");
  await expect(page.getByText(`@${username}`).last()).toBeVisible(); await expect(page.getByText("Two essays and a thesis.")).toBeVisible();
});

test("a profile photo uploads and shows", async ({ page }) => {
  await signUp(page, "Ada Quill"); await page.goto("/app/settings");
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 300, height: 200 } });
  await page.getByLabel("Profile photo").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: png });
  await expect(page.getByText("Photo updated")).toBeVisible();
  const src = await page.locator("#profile img").getAttribute("src");
  expect((await page.request.get(src!)).ok()).toBeTruthy();
  await page.getByLabel("Profile photo").setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("not an image") });
  await expect(page.getByText("We couldn't read that image. Try a JPG or PNG.")).toBeVisible();
});

test("social pages fit a phone, and Profile reaches the rest of the app @mobile", async ({ page, browser }) => {
  const ada = await signUp(page, "Ada Quill-Featherstonehaugh The Third"); const bo = await newPerson(browser, "Bo Marsh");
  await bo.page.goto("/app/friends"); await bo.page.getByRole("searchbox").fill(ada.username);
  await bo.page.getByRole("button", { name: /^Add Ada/ }).click(); await expect(bo.page.getByRole("button", { name: /^Cancel request to Ada/ }).first()).toBeVisible();
  await page.goto("/app/friends"); await expectNoOverflow(page);
  await page.getByRole("button", { name: "Accept Bo Marsh's request" }).click(); await expect(page.getByRole("link", { name: "Bo Marsh" })).toBeVisible();
  for (const path of ["friends", `friends/${bo.username}`, `friends/${ada.username}`, "leaderboard", "profile", "settings"]) { await page.goto(`/app/${path}`); await expect(page.getByRole("heading").first()).toBeVisible(); await expectNoOverflow(page); }
  await page.goto("/app/profile"); const more = page.getByRole("navigation", { name: "More" });
  await expect(more.getByRole("link")).toHaveText(["Progress", "Calendar", "Streak", "Study Rooms", "Challenges", "Achievements", "Notifications", "Settings"]);
  await page.getByRole("button", { name: "Sign out" }).click(); await page.waitForURL(/\/login/);
  await bo.context.close();
});
