import type { Metadata } from "next";
import { openTasks } from "@/features/focus/queries";
import { SoloFocus } from "@/features/focus/solo-focus";
import { requireMe, rpc } from "@/lib/data";
import type { TimerState, Today } from "@/lib/types";
export const metadata: Metadata = { title: "Focus" };
export default async function Page({ searchParams }: { searchParams: Promise<{ task?: string }> }) {
  const [{ profile, settings }, { task }] = await Promise.all([requireMe(), searchParams]);
  const timer = await rpc<TimerState>("get_my_timer"); // First: it books a session that ended while away.
  const [today, tasks] = await Promise.all([rpc<Today>("get_today"), openTasks(profile.id)]);
  return <SoloFocus initial={timer} userId={profile.id} tasks={tasks} saved={settings.focus_task_id} preselect={task ?? null} today={today.day.date} pomodoros={today.day.pomodoros} seconds={today.day.focus_seconds} />;
}
