import type { Metadata } from "next";
import { parseFilters, searchTasks } from "@/features/tasks/queries";
import { TasksView } from "@/features/tasks/tasks-view";
import { requireMe, rpc } from "@/lib/data";
import type { Today } from "@/lib/types";
export const metadata: Metadata = { title: "Tasks" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { settings } = await requireMe(); const filters = parseFilters(await searchParams);
  const [{ tasks, more }, today] = await Promise.all([searchTasks(filters), rpc<Today>("get_today")]);
  return <TasksView tasks={tasks} more={more} filters={filters} today={today.day.date} focusId={today.focus_task_id} timezone={settings.timezone} />;
}
