import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { ProgressView } from "@/features/progress/progress-view";
import { asRange, WEEKS } from "@/features/progress/summary";
import { must, requireMe, rpc } from "@/lib/data";
import { addDays } from "@/lib/dates";
import { serverClient } from "@/lib/supabase/server";
import type { ProgressRow, Today } from "@/lib/types";
export const metadata: Metadata = { title: "Progress" };

export default async function Page({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  await requireMe();
  const { day, streak } = await rpc<Today>("get_today");
  const rows = must(await (await serverClient()).from("daily_progress")
    .select("date,total_tasks,completed_tasks,threshold,completion_pct,streak_eligible,is_perfect,focus_seconds,pomodoros")
    .gte("date", addDays(day.date, -7 * WEEKS)).lte("date", day.date).order("date")) as ProgressRow[];
  return (
    <>
      <PageHeader title="Progress" />
      {rows.some((r) => r.total_tasks || r.focus_seconds)
        ? <ProgressView rows={rows} day={day} streak={streak} initial={asRange((await searchParams).range)} />
        : <EmptyState title="Your progress starts with a plan" body="Finish a few tasks or a focus session and this page fills in: completion, focus time and a map of your days." action={<ButtonLink href="/app/today">Plan today</ButtonLink>} />}
    </>
  );
}
