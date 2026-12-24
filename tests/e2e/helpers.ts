import { randomBytes } from "node:crypto";
import { expect, type Browser, type Page } from "@playwright/test";
/** Creates a throwaway account on the local backend and finishes onboarding. */
export async function signUp(page: Page, name = "Test Person") {
  const username = `t_${randomBytes(6).toString("hex")}`;
  await page.goto("/signup");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(`${username}@example.test`);
  await page.getByLabel("Password").fill(randomBytes(9).toString("hex"));
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/onboarding/);
  await page.getByLabel("Username").fill(username);
  await page.getByRole("button", { name: "Start planning" }).click();
  await page.waitForURL(/\/app\/today/);
  return { username, name };
}
/** A second person in their own browser session. */
export async function newPerson(browser: Browser, name: string) {
  const context = await browser.newContext(); const page = await context.newPage();
  return { page, context, ...(await signUp(page, name)) };
}
/** Fails when the page scrolls sideways. */
export async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}
/** Fills in past days, which the real API never allows. Uses the local backend's test-only route. */
export async function seedHistory(page: Page, days: { ago: number; total: number; completed: number; focus_seconds?: number; pomodoros?: number }[]) {
  const parts = (await page.context().cookies()).filter((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name)).sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
  const raw = parts.map((c) => decodeURIComponent(c.value)).join("");
  const session = JSON.parse(raw.startsWith("base64-") ? Buffer.from(raw.slice(7), "base64url").toString() : raw) as { access_token: string };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
  const r = await page.request.post(`${url}/local/v1/history`, { headers: { authorization: `Bearer ${session.access_token}` }, data: { days: days.map((d) => ({ focus_seconds: 0, pomodoros: 0, ...d })) } });
  expect(r.ok(), await r.text()).toBe(true);
}
