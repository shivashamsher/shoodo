import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { expectNoOverflow, seedHistory, signUp } from "./helpers";

const APP = ["today", "tasks", "focus", "progress", "calendar", "streak", "friends", "leaderboard", "study-rooms", "challenges", "achievements", "notifications", "profile", "settings"].map((p) => `/app/${p}`);
const PUBLIC = ["/", "/login", "/signup", "/forgot-password"];
const history = Array.from({ length: 60 }, (_, i) => ({ ago: i + 1, total: i % 9 === 8 ? 0 : 4, completed: i % 9 === 8 ? 0 : i === 12 ? 1 : 3 + (i % 3 === 0 ? 1 : 0), focus_seconds: (i % 5) * 1500, pomodoros: i % 5 }));

function watch(page: Page) {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`${page.url()} crashed: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") problems.push(`${page.url()} logged: ${m.text().slice(0, 300)}`); });
  page.on("response", (r) => { if (r.status() >= 500) problems.push(`${r.url()} answered ${r.status()}`); });
  return problems;
}
async function audit(page: Page, paths: string[], theme: "light" | "dark") {
  const found: string[] = [];
  for (const path of paths) {
    await page.goto(path); await page.waitForLoadState("networkidle"); await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.locator("h1").first(), `${path} needs a heading`).toBeAttached();
    await page.waitForTimeout(350); // let entrance animations finish so contrast is measured at rest
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    for (const v of r.violations) found.push(`${path} [${v.id}] ${v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} ${n.any[0]?.message ?? ""}`).join(" | ")}`);
  }
  expect(found).toEqual([]);
}
for (const theme of ["light", "dark"] as const) {
  for (const [part, paths] of [["first half", APP.slice(0, 7)], ["second half", APP.slice(7)]] as const) {
    test(`app pages are accessible and error-free, ${theme}, ${part}`, async ({ page }) => {
      const problems = watch(page); await signUp(page, "Ax Audit"); await seedHistory(page, history);
      await page.getByLabel("Add a task for today").fill("Water the plants"); await page.keyboard.press("Enter"); await expect(page.getByRole("checkbox")).toBeEnabled();
      await page.evaluate((t) => localStorage.setItem("shoodo-theme", t), theme);
      await audit(page, [...paths], theme); expect(problems).toEqual([]);
    });
  }
  test(`public pages are accessible and error-free, ${theme}`, async ({ page }) => {
    const problems = watch(page); await page.goto("/login"); await page.evaluate((t) => localStorage.setItem("shoodo-theme", t), theme);
    await audit(page, PUBLIC, theme); expect(problems).toEqual([]);
  });
}
test("no page scrolls sideways on a small phone @mobile", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const p of PUBLIC) { await page.goto(p); await expectNoOverflow(page); }
  await signUp(page, "Bartholomew Featherstonehaugh-Cholmondeley"); await seedHistory(page, history);
  for (const p of APP) { await page.goto(p); await page.waitForLoadState("networkidle"); await expectNoOverflow(page); }
});
test("a week of good days shows as a streak everywhere", async ({ page }) => {
  await signUp(page, "Week Long"); await seedHistory(page, Array.from({ length: 6 }, (_, i) => ({ ago: i + 1, total: 4, completed: i === 2 ? 4 : 3, focus_seconds: 1500, pomodoros: 1 })));
  await page.reload(); await expect(page.getByLabel("Summary").getByText("6 days")).toBeVisible();
  await page.getByLabel("Add a task for today").fill("Keep going"); await page.keyboard.press("Enter"); const box = page.getByRole("checkbox", { name: "Keep going" }); await expect(box).toBeEnabled(); await box.click();
  await expect(page.getByLabel("Summary").getByText("7 days")).toBeVisible(); await expect(page.getByLabel("Today's tasks")).toHaveAttribute("aria-busy", "false");
  await page.goto("/app/streak"); await expect(page.getByText("A milestone worth noticing.")).toBeVisible();
  await page.goto("/app/calendar"); await expect(page.getByRole("link", { name: /perfect day/ }).first()).toBeVisible();
});
test("works with the keyboard alone", async ({ page }) => {
  await signUp(page, "Key Board"); await page.reload(); await page.keyboard.press("Tab"); await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter"); await expect(page.getByRole("button", { name: "Add", exact: true })).toBeEnabled(); await page.getByLabel("Add a task for today").focus(); await page.keyboard.type("Typed only"); await page.keyboard.press("Enter");
  const box = page.getByRole("checkbox", { name: "Typed only" }); await expect(box).toBeEnabled(); await box.focus(); await page.keyboard.press("Space"); await expect(box).toBeChecked();
});
test("typing before the page is ready loses nothing", async ({ page }) => {
  await signUp(page, "Early Bird"); let release = () => {}; const held = new Promise<void>((r) => { release = r; });
  await page.route(/_next\/static\/.*\.js/, async (r) => { await held; await r.continue(); });
  await page.reload({ waitUntil: "commit" }); const box = page.getByLabel("Add a task for today"); const add = page.getByRole("button", { name: "Add", exact: true });
  await box.fill("Typed early"); await expect(add).toBeDisabled(); await box.press("Enter"); release();
  await expect(add).toBeEnabled(); await expect(box).toHaveValue("Typed early"); await box.press("Enter"); await expect(page.getByRole("checkbox", { name: "Typed early" })).toBeEnabled();
});
test("sends security headers", async ({ request }) => {
  const h = (await request.get("/login")).headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'"); expect(h["x-content-type-options"]).toBe("nosniff"); expect(h["x-powered-by"]).toBeUndefined();
});
for (const theme of ["light", "dark"] as const) test(`a live study room is accessible and error-free, ${theme}`, async ({ page }, info) => {
  const problems = watch(page); await signUp(page, "Room Audit"); await page.evaluate((t) => localStorage.setItem("shoodo-theme", t), theme);
  await page.goto("/app/study-rooms"); await page.getByRole("button", { name: "Create a room" }).click(); await page.getByLabel("Room name").fill("Library"); await page.getByRole("button", { name: "Create room" }).click(); await page.waitForURL(/study-rooms\/[0-9a-f-]{36}/);
  await page.getByRole("button", { name: "Start focus" }).click(); await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await audit(page, [new URL(page.url()).pathname], theme); expect(problems).toEqual([]);
  await page.screenshot({ path: info.outputPath("room.png") }); await page.setViewportSize({ width: 390, height: 844 }); await page.screenshot({ path: info.outputPath("room-phone.png") });
});
