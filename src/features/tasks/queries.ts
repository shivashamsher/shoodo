import "server-only";
import { must } from "@/lib/data";
import { serverClient } from "@/lib/supabase/server";
import { CATEGORIES, PRIORITIES, type Category, type Priority, type Task } from "@/lib/types";
export const TASK_COLUMNS = "id,title,description,category,priority,due_date,is_private,completed,completed_at,created_at";
const rank: Record<Priority, number> = { high: 0, medium: 1, low: 2 };
export const byImportance = (a: Task, b: Task) => Number(a.completed) - Number(b.completed) || rank[a.priority] - rank[b.priority] || a.created_at.localeCompare(b.created_at);

export async function tasksForToday(today: string) {
  const db = await serverClient();
  const [due, overdue] = await Promise.all([
    db.from("tasks").select(TASK_COLUMNS).eq("due_date", today).order("created_at").limit(300),
    db.from("tasks").select(TASK_COLUMNS).lt("due_date", today).eq("completed", false).order("due_date", { ascending: false }).limit(50),
  ]);
  return { due: (must(due) as Task[]).sort(byImportance), overdue: must(overdue) as Task[] };
}
const SORTS = ["due", "priority", "newest", "title"] as const;
export type TaskFilters = { q: string; status: "open" | "done" | "all"; category: Category | ""; priority: Priority | ""; sort: (typeof SORTS)[number]; limit: number };
export function parseFilters(p: Record<string, string | string[] | undefined>): TaskFilters {
  const one = (k: string) => (typeof p[k] === "string" ? (p[k] as string) : ""); const pick = <T extends string>(v: string, list: readonly T[], d: T | "") => (list.includes(v as T) ? (v as T) : d);
  return { q: one("q").slice(0, 100), status: pick(one("status"), ["open", "done", "all"] as const, "open") as TaskFilters["status"], category: pick(one("category"), CATEGORIES, ""), priority: pick(one("priority"), PRIORITIES, ""), sort: pick(one("sort"), SORTS, "due") as TaskFilters["sort"], limit: Math.min(1000, Math.max(50, Number(one("limit")) || 50)) };
}
export async function searchTasks(f: TaskFilters) {
  const db = await serverClient();
  const run = async (priority: Priority | "") => {
    let q = db.from("tasks").select(TASK_COLUMNS).limit(f.limit + 1);
    if (f.status !== "all") q = q.eq("completed", f.status === "done");
    if (f.category) q = q.eq("category", f.category);
    if (priority) q = q.eq("priority", priority);
    if (f.q.trim()) q = q.ilike("title", `%${f.q.trim().replace(/[\\%_]/g, "\\$&").replaceAll("*", "")}%`);
    if (f.sort === "title") q = q.order("title"); else if (f.sort === "due" && f.status === "done") q = q.order("completed_at", { ascending: false }); else if (f.sort !== "newest") q = q.order("due_date", { ascending: true, nullsFirst: false });
    return must(await q.order("created_at", { ascending: false }).order("id")) as Task[];
  };
  // Priority is stored as a word, so each level is fetched in turn to sort them properly.
  const rows = f.sort === "priority" && !f.priority ? (await Promise.all(PRIORITIES.map(run))).flat() : await run(f.priority);
  return { tasks: rows.slice(0, f.limit), more: rows.length > f.limit };
}
