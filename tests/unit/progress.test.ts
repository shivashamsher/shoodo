import { describe, expect, it } from "vitest";
import { perfectRun, standing } from "@/features/achievements/standing";
import { challengeSchema, goalText, progressText } from "@/features/challenges/schema";
import { fillDays, heatLevel, lastWeeks, period, totals } from "@/features/progress/summary";
import type { Day, ProgressRow } from "@/lib/types";

const row = (date: string, total: number, done: number, threshold = 75): ProgressRow => ({ date, total_tasks: total, completed_tasks: done, threshold, completion_pct: total ? Math.floor((done * 100) / total) : 0, streak_eligible: total > 0 && done * 100 >= threshold * total, is_perfect: total > 0 && done === total, focus_seconds: 0, pomodoros: 0 });

describe("progress", () => {
  it("covers whole calendar periods", () => {
    expect(period("week", "2026-12-24")).toMatchObject({ from: "2026-12-21", days: 7, prevFrom: "2026-12-14" });
    expect(period("week", "2026-12-27")).toMatchObject({ from: "2026-12-21" });
    expect(period("month", "2026-03-31")).toMatchObject({ from: "2026-03-01", days: 31, prevFrom: "2026-02-01", prevDays: 28 });
  });
  it("weighs days by their tasks and rounds down, so 74.9% never shows as 75%", () => {
    const t = totals(fillDays([row("2026-12-21", 1, 1), row("2026-12-22", 3, 1)], "2026-12-21", 7, "2026-12-24", 75));
    expect(t).toMatchObject({ completed: 2, total: 4, pct: 50, planned: 2, secured: 1, perfect: 1 });
    expect(totals([]).pct).toBeNull();
  });
  it("keeps each day's own line and leaves future days out", () => {
    const d = fillDays([row("2026-12-21", 4, 3, 75), row("2026-12-24", 2, 1, 90)], "2026-12-21", 7, "2026-12-24", 90);
    expect(d.map((x) => x.threshold)).toEqual([75, 75, 75, 90, 90, 90, 90]);
    expect(d.map((x) => x.future)).toEqual([false, false, false, false, true, true, true]);
  });
  it("lines up 26 weeks, Monday first, ending this week", () => {
    const w = lastWeeks([row("2026-12-24", 2, 2)], "2026-12-24", 75);
    expect(w).toHaveLength(26); expect(w[0].from).toBe("2026-06-29"); expect(w[25]).toMatchObject({ from: "2026-12-21", pct: 100 }); expect(w[24].pct).toBeNull();
  });
  it("gives every kind of day its own intensity", () => {
    expect([row("d", 0, 0), row("d", 4, 1), row("d", 4, 2), row("d", 4, 3), row("d", 4, 4)].map((r) => heatLevel({ total: r.total_tasks, pct: r.completion_pct, secured: r.streak_eligible, perfect: r.is_perfect }))).toEqual([0, 1, 2, 3, 4]);
  });
});
describe("challenges", () => {
  it("rejects goals nobody could reach", () => {
    expect(challengeSchema.safeParse({ name: "x", kind: "secured_days", target: 8, days: 7 }).success).toBe(false);
    expect(challengeSchema.safeParse({ name: "x", kind: "tasks", target: 8, days: 7 }).success).toBe(true);
    expect(challengeSchema.safeParse({ name: " ", kind: "tasks", target: NaN, days: 367 }).error?.issues).toHaveLength(3);
  });
  it("describes goals in plain words", () => {
    expect(goalText("secured_days", 7, 7)).toBe("Secure all 7 days"); expect(goalText("secured_days", 5, 7)).toBe("Secure 5 of 7 days"); expect(progressText("focus_minutes", 90, 600)).toBe("1h 30m of 10h");
  });
});
describe("achievements", () => {
  const day = { perfect: false, total: 4, completed: 1 } as Day;
  it("counts perfect days in a row, keeping yesterday's run while today is open", () => {
    expect(perfectRun(["2026-12-22", "2026-12-23"], "2026-12-24")).toBe(2); expect(perfectRun(["2026-12-22", "2026-12-24"], "2026-12-24")).toBe(1); expect(perfectRun([], "2026-12-24")).toBe(0);
  });
  it("says a finished streak is waiting for the day to end", () => {
    const x = { day, streak: { current: 7, best: 7, perfect_days: 0 }, tasks: 12, perfect: 0 };
    expect(standing("streak_7", x)).toEqual({ done: 7, note: "Yours when today ends" }); expect(standing("streak_30", x)).toEqual({ done: 7, note: "7 of 30 days" }); expect(standing("tasks_100", x).note).toBe("12 of 100 tasks");
  });
});
