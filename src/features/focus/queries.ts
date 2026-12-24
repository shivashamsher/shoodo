import "server-only";
import { must } from "@/lib/data";
import { serverClient } from "@/lib/supabase/server";
import type { FocusTask } from "./focus-task";
/** Open tasks for the focus picker, soonest first. */
export async function openTasks(userId: string) {
  return must(await (await serverClient()).from("tasks").select("id,title").eq("user_id", userId).eq("completed", false).order("due_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(100)) as FocusTask[];
}
