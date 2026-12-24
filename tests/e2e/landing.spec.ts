import { expect, test, type Page } from "@playwright/test";
import { expectNoOverflow, signUp } from "./helpers";

async function crossTheLine(page: Page) {
  await page.goto("/");
  const demo = page.getByRole("region", { name: "Try a sample day" });
  const status = demo.getByRole("status"); const bar = demo.getByRole("progressbar");
  await expect(status).toContainText("2 more tasks to secure your streak");
  await expect(demo.getByText("12", { exact: true })).toBeVisible();

  await demo.getByRole("checkbox", { name: /Read chapter 7/ }).check();
  await expect(status).toContainText("1 more task to secure your streak");

  // Exactly 75% counts, as it does in the app.
  await demo.getByRole("checkbox", { name: /Run 5 km/ }).check();
  await expect(bar).toHaveAttribute("aria-valuenow", "75");
  await expect(status).toContainText("Streak secured.");
  await expect(demo.getByText("13", { exact: true })).toBeVisible();

  await demo.getByRole("checkbox", { name: /Water the plants/ }).check();
  await expect(status).toContainText("Perfect day.");
  await demo.getByRole("checkbox", { name: /Water the plants/ }).uncheck();
  await demo.getByRole("checkbox", { name: /Run 5 km/ }).uncheck();
  await expect(status).toContainText("1 more task");
  await expectNoOverflow(page);
}
test("the sample day crosses the line", ({ page }) => crossTheLine(page));
test("the sample day crosses the line on a phone @mobile", ({ page }) => crossTheLine(page));

test("the smallest phones don't scroll sideways @mobile", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await expectNoOverflow(page);
});

test("the sample day works from the keyboard", async ({ page }) => {
  await page.goto("/");
  const second = page.getByRole("checkbox", { name: /Read chapter 7/ });
  await second.focus(); await page.keyboard.press("Space");
  await expect(second).toBeChecked();
  await page.keyboard.press("Tab"); await page.keyboard.press("Space");
  await expect(page.getByRole("region", { name: "Try a sample day" }).getByRole("status")).toContainText("Streak secured.");
});

test("leads to sign-up", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("main").getByRole("link", { name: "Create account" }).first().click();
  await page.waitForURL(/\/signup$/);
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
});

test("signed-in visitors go straight to the app", async ({ page }) => {
  await signUp(page);
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Create account" })).toHaveCount(0);
  await expect(page.getByRole("banner").getByRole("link", { name: "Open SHOODO" })).toHaveAttribute("href", "/app/today");
});

test("search engines are kept out of private areas", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /app"); expect(robots).toContain("Disallow: /invite");
  expect((await request.get("/sitemap.xml")).ok()).toBe(true);
  expect((await request.get("/manifest.webmanifest")).ok()).toBe(true);
});
