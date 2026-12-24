import { heatLevel as dayHeat } from "@/lib/progress";
import { addDays, addMonths, daysInMonth, formatDay, formatFocus, startOfMonth, weekday } from "@/lib/dates";
import type { ProgressRow } from "@/lib/types";
import { plural } from "@/lib/utils";

export const WEEKS = 26;
export const RANGES = [{ value: "today", label: "Today" }, { value: "week", label: "This week" }, { value: "month", label: "This month" }] as const;
export type Range = (typeof RANGES)[number]["value"];
export const asRange = (v?: string): Range => RANGES.find((r) => r.value === v)?.value ?? "week";

export type DayPoint = { date: string; total: number; completed: number; pct: number; threshold: number; secured: boolean; perfect: boolean; focus: number; pomodoros: number; future: boolean };

export const weekStart = (d: string) => addDays(d, -weekday(d));

/** The dates a range covers, and the period just before it for comparison. */
export function period(range: Range, today: string) {
  if (range === "today") return { from: today, days: 1, prevFrom: addDays(today, -1), prevDays: 1, previous: "Yesterday" };
  if (range === "week") { const from = weekStart(today); return { from, days: 7, prevFrom: addDays(from, -7), prevDays: 7, previous: "Last week" }; }
  const prevFrom = addMonths(today, -1);
  return { from: startOfMonth(today), days: daysInMonth(today), prevFrom, prevDays: daysInMonth(prevFrom), previous: "Last month" };
}

/** One entry per calendar day, including days with nothing recorded. `rows` must be in date order. */
export function fillDays(rows: ProgressRow[], from: string, count: number, today: string, threshold: number): DayPoint[] {
  const byDate = new Map(rows.map((r) => [r.date, r])); const past = rows.filter((r) => r.date < today);
  // Days without a row have no line of their own, so they borrow the last one in force.
  let line = (past.findLast((r) => r.date < from) ?? past[0])?.threshold ?? threshold;
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(from, i); const future = date > today; const r = future ? undefined : byDate.get(date);
    line = date >= today ? threshold : (r?.threshold ?? line);
    return {
      date, future, threshold: line, total: r?.total_tasks ?? 0, completed: r?.completed_tasks ?? 0, pct: r?.completion_pct ?? 0,
      secured: r?.streak_eligible ?? false, perfect: r?.is_perfect ?? false, focus: r?.focus_seconds ?? 0, pomodoros: r?.pomodoros ?? 0,
    };
  });
}

export function totals(days: DayPoint[]) {
  const t = { total: 0, completed: 0, focus: 0, pomodoros: 0, planned: 0, secured: 0, perfect: 0 };
  for (const d of days) {
    t.total += d.total; t.completed += d.completed; t.focus += d.focus; t.pomodoros += d.pomodoros;
    t.planned += d.total ? 1 : 0; t.secured += d.secured ? 1 : 0; t.perfect += d.perfect ? 1 : 0;
  }
  return { ...t, pct: t.total ? Math.floor((t.completed * 100) / t.total) : null };
}

export type Week = ReturnType<typeof totals> & { from: string; days: DayPoint[] };
export function lastWeeks(rows: ProgressRow[], today: string, threshold: number): Week[] {
  const from = addDays(weekStart(today), -7 * (WEEKS - 1)); const days = fillDays(rows, from, WEEKS * 7, today, threshold);
  return Array.from({ length: WEEKS }, (_, i) => { const d = days.slice(i * 7, i * 7 + 7); return { ...totals(d), from: d[0].date, days: d }; });
}

/** 0 no tasks, 1 under half, 2 half or more, 3 secured, 4 perfect. Matches the heat-0..4 colors. */
export function heatLevel(d: { total: number; pct: number; secured: boolean; perfect: boolean }): 0 | 1 | 2 | 3 | 4 {
  return dayHeat({ total_tasks: d.total, completion_pct: d.pct, streak_eligible: d.secured, is_perfect: d.perfect });
}
export const HEAT_CLASS = ["bg-heat-0", "bg-heat-1", "bg-heat-2", "bg-heat-3", "bg-heat-4"] as const;
export const HEAT_LABEL = ["No tasks", "Under half", "Half or more", "Secured", "Perfect"] as const;

export function dayStatus(d: DayPoint, today: string) {
  if (d.perfect) return "Perfect day"; if (d.secured) return `Secured, line at ${d.threshold}%`;
  return d.date === today ? `Still open, line at ${d.threshold}%` : `Below your ${d.threshold}% line`;
}
export const focusText = (d: { focus: number; pomodoros: number }) => `${formatFocus(d.focus)} focus, ${plural(d.pomodoros, "Pomodoro")}`;
/** Everything the tooltip shows, as one sentence for assistive tech. */
export function dayLabel(d: DayPoint, today: string) {
  return [`${formatDay(d.date)}: ${d.total ? `${d.pct}%, ${d.completed} of ${plural(d.total, "task")}` : "no tasks"}`, d.total ? dayStatus(d, today) : "", d.focus ? focusText(d) : ""].filter(Boolean).join(". ");
}
