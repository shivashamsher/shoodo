import { describe, expect, it } from "vitest";
import { addDays, addMonths, daysInMonth, formatFocus, relativeDay, weekday } from "@/lib/dates";
import { friendlyError } from "@/lib/errors";
import { computeDay } from "@/lib/progress";
import { safeNext } from "@/lib/safe-next";
describe("computeDay", () => {
  it.each([[0, 0, 0, false, 0], [1, 1, 100, true, 0], [10, 6, 60, false, 2], [10, 7, 70, false, 1], [10, 8, 80, true, 0], [4, 3, 75, true, 0], [3, 2, 66, false, 1]])("%i/%i", (t, c, pct, secured, needed) => expect(computeDay(t, c, 75)).toMatchObject({ pct, secured, needed }));
});
it("does calendar arithmetic across DST, months and leap years", () => {
  expect(addDays("2026-03-08", 1)).toBe("2026-03-09"); expect(addDays("2028-02-28", 1)).toBe("2028-02-29"); expect(addMonths("2026-01-31", 1)).toBe("2026-02-01");
  expect(daysInMonth("2028-02-10")).toBe(29); expect(weekday("2026-03-09")).toBe(0); expect(relativeDay("2026-03-11", "2026-03-10")).toBe("Tomorrow"); expect(formatFocus(5400)).toBe("1h 30m");
});
it("only redirects inside the app", () => {
  for (const bad of ["https://evil.test", "//evil.test", "/\\evil.test", "/app/../../x", "/application", null]) expect(safeNext(bad)).toBe("/app/today");
  expect(safeNext("/invite/abc")).toBe("/invite/abc");
});
it("never shows raw backend errors", () => { expect(friendlyError({ code: "XX000", message: "relation tasks exploded" })).toBe("Something went wrong. Try again."); });
