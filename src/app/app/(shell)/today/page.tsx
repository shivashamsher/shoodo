import type { Metadata } from "next";
import { tasksForToday } from "@/features/tasks/queries";
import { TodayView } from "@/features/tasks/today-view";
import { requireMe, rpc } from "@/lib/data";
import type { Today } from "@/lib/types";
export const metadata: Metadata = { title: "Today" };
export default async function Page() {
  const [{ profile, settings }, data] = await Promise.all([requireMe(), rpc<Today>("get_today")]);
  const { due, overdue } = await tasksForToday(data.day.date);
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: settings.timezone }).format(new Date()));
  const part = hour < 5 ? "Still up" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return <TodayView data={data} due={due} overdue={overdue} greeting={`${part}, ${profile.display_name.split(" ")[0]}`} timezone={settings.timezone} />;
}
