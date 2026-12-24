import { Flame } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader, Section, Stats } from "@/components/ui/page";
import { ProgressBar } from "@/components/ui/progress";
import { describeDay, progressBetween } from "@/features/streak/queries";
import { requireMe, rpc } from "@/lib/data";
import { addDays, formatDay, weekday } from "@/lib/dates";
import { heatLevel } from "@/lib/progress";
import type { Today } from "@/lib/types";
import { cn, plural } from "@/lib/utils";
export const metadata: Metadata = { title: "Streak" };
const MILESTONES = [7, 30, 100, 365]; const HEAT = ["bg-heat-0", "bg-heat-1", "bg-heat-2", "bg-heat-3", "bg-heat-4"];
export default async function Page() {
  await requireMe(); const { day, streak } = await rpc<Today>("get_today"); const first = addDays(day.date, -weekday(day.date) - 28);
  const rows = await progressBetween(first, day.date); const days = Array.from({ length: 35 }, (_, i) => addDays(first, i));
  const next = MILESTONES.find((m) => m > streak.current); const hit = day.secured && MILESTONES.includes(streak.current); const recent = [...rows.values()].filter((r) => r.streak_eligible).reverse().slice(0, 7);
  return (
    <>
      <PageHeader title="Streak" />
      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div>
          <div className="flex items-center gap-4"><Flame aria-hidden strokeWidth={1.5} className={cn("size-16 shrink-0", day.secured ? "fill-flame text-flame" : "text-line-strong", hit && "animate-pop")} />
            <p><span className={cn("num block font-display text-7xl leading-none font-extrabold tracking-[-0.04em]", hit && "animate-pop text-ember")}>{streak.current}</span><span className="text-muted">{streak.current === 1 ? "day" : "days"} in a row{hit && ". A milestone worth noticing."}</span></p></div>
          <p className="mt-5 text-lg font-semibold">{day.total === 0 ? (streak.current ? "Nothing planned today. Your streak is paused, not lost." : "Plan a task today to start one.") : day.perfect ? "💯 Perfect day!" : day.secured ? "🔥 Streak secured!" : `${plural(day.needed, "more task")} to secure your streak`}</p>
          <ProgressBar pct={day.pct} threshold={day.threshold} size="lg" flag label="Today's completion" className="mt-14" />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted"><span className="num">Today {day.pct}%, your line is {day.threshold}%</span><ButtonLink href="/app/today" size="sm" variant="secondary">Go to today</ButtonLink></div>
          <Stats className="mt-10" items={[{ label: "Best streak", value: streak.best }, { label: "Perfect days", value: streak.perfect_days }, ...(next ? [{ label: "Next milestone", value: `${next} days` }] : [])]} />
        </div>
        <Section title="Last five weeks" className="mt-0">
          <ol className="grid grid-cols-7 gap-1.5">{["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <li key={i} aria-hidden className="text-center text-xs text-muted">{d}</li>)}
            {days.map((d) => { const r = rows.get(d); const l = heatLevel(r); const future = d > day.date; const text = `${formatDay(d, { month: "long", day: "numeric" })}: ${describeDay(r, d < day.date)}`; return <li key={d} title={future ? undefined : text} aria-hidden={future || undefined} className={cn("grid aspect-square place-items-center rounded-sm", future ? "border border-dashed" : HEAT[l], d === day.date && "outline-2 outline-offset-1 outline-ink")}><span className="sr-only">{text}</span>{l >= 3 && !future && <Flame aria-hidden className="size-3.5 fill-current text-[#3d1d0b]" />}</li>; })}</ol>
          <p className="mt-3 text-sm text-muted">A flame marks a day that counted. Bright orange is a perfect day, and lilac is a day below your line.</p>
        </Section>
      </div>
      <Section title="Recent successful days">{recent.length ? <ul>{recent.map((r) => <li key={r.date} className="flex items-center justify-between gap-4 border-b py-3 last:border-0"><span>{formatDay(r.date, { weekday: "long", month: "short", day: "numeric" })}</span><span className="num text-muted">{r.is_perfect && <span className="mr-3 font-medium text-ink">Perfect</span>}{r.completed_tasks}/{r.total_tasks} tasks</span></li>)}</ul> : <p className="text-muted">Days that reach your line will appear here.</p>}</Section>
      <Section title="How it works"><p className="max-w-prose text-muted">A day counts when you finish at least {day.threshold}% of its tasks before midnight. A day with nothing planned pauses your streak. Three empty days in a row end it.</p></Section>
    </>
  );
}
