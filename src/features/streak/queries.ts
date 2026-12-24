import "server-only";
import { must } from "@/lib/data";
import { serverClient } from "@/lib/supabase/server";
import type { ProgressRow } from "@/lib/types";
export async function progressBetween(from: string, to: string) {
  const db = await serverClient();
  const rows = must(await db.from("daily_progress").select("date,total_tasks,completed_tasks,threshold,completion_pct,streak_eligible,is_perfect,focus_seconds,pomodoros").gte("date", from).lte("date", to).order("date")) as ProgressRow[];
  return new Map(rows.map((r) => [r.date, r]));
}
/** One plain sentence describing a day, used for labels and summaries. */
export function describeDay(r: ProgressRow | undefined, isPast: boolean) {
  if (!r || r.total_tasks === 0) return isPast ? "No tasks planned" : "Nothing planned";
  return `${r.completed_tasks} of ${r.total_tasks} tasks, ${r.completion_pct}%${r.is_perfect ? ", perfect day" : r.streak_eligible ? ", counted" : ""}`;
}
