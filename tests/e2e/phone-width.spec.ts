import { expect, test, type Page } from "@playwright/test";
import { signUp } from "./helpers";

// Anything that pokes out past the right edge, even for a moment, makes a phone zoom the whole page out.
async function watchWidth(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { widest: number }; w.widest = 0;
    const look = () => { w.widest = Math.max(w.widest, document.documentElement.scrollWidth, window.innerWidth); requestAnimationFrame(look); };
    look();
  });
}
const widest = (page: Page) => page.evaluate(() => (window as unknown as { widest: number }).widest);

test("finishing the day doesn't zoom the page out @mobile", async ({ page }) => {
  await signUp(page);
  const screen = page.viewportSize()!.width;
  await page.getByRole("button", { name: /add (a )?task/i }).last().click();
  await page.getByRole("textbox").first().fill("Read"); await page.keyboard.press("Enter");
  await expect(page.getByRole("checkbox", { name: /Read/ })).toBeEnabled();
  await page.keyboard.press("Escape");
  await watchWidth(page);
  await page.getByRole("checkbox", { name: /Read/ }).check();
  await expect(page.locator(".animate-confetti").first()).toBeAttached();
  await page.waitForTimeout(1500); // the whole burst
  expect(await widest(page)).toBeLessThanOrEqual(screen);
});

test("menus, dialogs and moving around don't zoom the page out @mobile", async ({ page }) => {
  await signUp(page);
  const screen = page.viewportSize()!.width;
  await watchWidth(page);
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByLabel("Task", { exact: true }).fill("Read");
  await page.getByRole("dialog").getByRole("button", { name: "Add task" }).click();
  await expect(page.getByRole("checkbox", { name: /Read/ })).toBeEnabled();
  await page.getByRole("button", { name: "Actions for Read" }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  for (const [tab, path] of [["Tasks", "tasks"], ["Focus", "focus"], ["Friends", "friends"], ["Profile", "profile"], ["Today", "today"]]) {
    await page.getByRole("link", { name: tab, exact: true }).last().click();
    await page.waitForURL(new RegExp(`/app/${path}`));
    await page.waitForTimeout(400); // the page's entrance animation
  }
  expect(await widest(page)).toBeLessThanOrEqual(screen);
});
