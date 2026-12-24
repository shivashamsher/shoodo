import { addDays } from "@/lib/dates";
import type { Day, Streak } from "@/lib/types";
import { plural } from "@/lib/utils";

/** Consecutive perfect calendar days ending today, or yesterday while today is still open. */
export function perfectRun(perfectDates: string[], today: string) {
  const set = new Set(perfectDates); let d = set.has(today) ? today : addDays(today, -1); let n = 0;
  while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
/** How far along a locked achievement is. Day-based ones are only awarded once the day has ended. */
export function standing(id: string, x: { day: Day; streak: Streak; tasks: number; perfect: number }): { done: number; note: string } {
  const days = (have: number, need: number) => (have >= need ? { done: need, note: "Yours when today ends" } : { done: have, note: `${have} of ${plural(need, "day")}` });
  const streak = /^streak_(\d+)$/.exec(id);
  if (streak) return days(x.streak.current, Number(streak[1]));
  if (id === "perfect_week") return days(x.perfect, 7);
  if (id === "perfect_day") return x.day.perfect ? { done: 0, note: "Yours when today ends" } : { done: 0, note: x.day.total ? `Today: ${x.day.completed} of ${plural(x.day.total, "task")}` : "Not yet" };
  if (id === "tasks_100") return x.tasks >= 100 ? { done: 100, note: "Yours with the next task you finish" } : { done: x.tasks, note: `${x.tasks} of 100 tasks` };
  return { done: 0, note: "Not yet" };
}
