import { expect, test, type Page } from "@playwright/test";
import { expectNoOverflow, signUp } from "./helpers";
const add = async (page: Page, title: string) => { await page.getByLabel("Add a task for today").fill(title); await page.keyboard.press("Enter"); await expect(page.getByRole("checkbox", { name: title })).toBeEnabled(); };
const saved = (page: Page) => expect(page.getByLabel("Today's tasks")).toHaveAttribute("aria-busy", "false");
test("plan, do, secure the streak, and keep it after a reload", async ({ page }) => {
  await signUp(page, "Ada Core"); await expect(page.getByText("Nothing planned yet.")).toBeVisible();
  for (const t of ["One", "Two", "Three", "Four"]) await add(page, t);
  await expect(page.getByText("3 more tasks to secure your streak")).toBeVisible();
  for (const t of ["One", "Two"]) await page.getByRole("checkbox", { name: t }).click();
  await expect(page.getByText("1 more task to secure your streak")).toBeVisible();
  await page.getByRole("checkbox", { name: "Three" }).click(); await expect(page.getByLabel("Today's progress").getByText("🔥 Streak secured!")).toBeVisible();
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(3); await saved(page); await page.reload();
  await expect(page.getByLabel("Summary").getByText("1 day")).toBeVisible(); await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "75");
  await page.getByRole("checkbox", { name: "Three" }).click(); await expect(page.getByText("1 more task to secure your streak")).toBeVisible();
  await page.getByRole("checkbox", { name: "Three" }).click(); await page.getByRole("checkbox", { name: "Four" }).click(); await expect(page.getByLabel("Today's progress").getByText("💯 Perfect day!")).toBeVisible();
  await saved(page); await page.goto("/app/streak"); await expect(page.getByText("💯 Perfect day!")).toBeVisible();
  await page.goto("/app/calendar"); await expect(page.getByLabel("Day summary").getByText("4/4")).toBeVisible();
});
test("edit, search, filter and delete tasks", async ({ page }) => {
  await signUp(page, "Ed Itor"); await add(page, "Write essay"); await add(page, "Buy 100% oat milk"); await page.goto("/app/tasks");
  await page.getByRole("button", { name: "Edit Write essay" }).click(); await page.getByLabel("Notes").fill("private words"); await page.getByLabel("Task", { exact: true }).fill("Write long essay"); await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("checkbox", { name: "Write long essay" })).toBeVisible();
  await page.getByLabel("Search tasks").fill("100%"); await expect(page.getByRole("checkbox")).toHaveCount(1); await page.getByLabel("Search tasks").fill("zzz"); await expect(page.getByText("No tasks match.")).toBeVisible(); await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByRole("checkbox")).toHaveCount(2); await page.getByLabel("Sort by").selectOption("priority"); await expect(page).toHaveURL(/sort=priority/);
  await page.getByRole("button", { name: "Actions for Write long essay" }).click(); await page.getByRole("menuitem", { name: "Delete" }).click(); await page.getByRole("button", { name: "Delete task" }).click(); await expect(page.getByRole("checkbox")).toHaveCount(1);
});
test("signed-out visitors are sent to sign in, and cannot be redirected off-site", async ({ page }) => {
  await page.goto("/app/tasks"); await expect(page).toHaveURL(/login\?next=%2Fapp%2Ftasks/);
  await page.getByLabel("Email").fill("nobody@example.test"); await page.getByLabel("Password").fill("not-a-real-one"); await page.getByRole("button", { name: "Sign in" }).click(); await expect(page.getByText("That email and password don't match.")).toBeVisible();
  await page.goto("/login?next=//evil.test"); await expect(page.locator("input[name=next]")).toHaveValue("");
});
test("works on a phone @mobile", async ({ page }) => {
  await signUp(page, "Mo Bile"); await page.getByRole("button", { name: "Add task" }).click(); await page.getByLabel("Task", { exact: true }).fill("A fairly long task title that needs to wrap onto a second line on phones"); await page.getByRole("dialog").getByRole("button", { name: "Add task" }).click();
  await expect(page.getByRole("checkbox")).toHaveCount(1); for (const p of ["today", "tasks", "streak", "calendar"]) { await page.goto(`/app/${p}`); await expectNoOverflow(page); }
});
