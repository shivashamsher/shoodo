import { Check, ChevronLeft, ChevronRight, Flame } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader, Stats } from "@/components/ui/page";
import { ProgressBar } from "@/components/ui/progress";
import { describeDay, progressBetween } from "@/features/streak/queries";
import { TASK_COLUMNS } from "@/features/tasks/queries";
import { must, requireMe, rpc } from "@/lib/data";
import { addDays, addMonths, daysInMonth, formatDay, formatFocus, startOfMonth, weekday } from "@/lib/dates";
import { serverClient } from "@/lib/supabase/server";
import type { Task, Today } from "@/lib/types";
import { cn } from "@/lib/utils";
export const metadata: Metadata = { title: "Calendar" };
const valid = (s: string | undefined) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s) && s > "2000" && s < "2100" ? s : undefined);
export default async function Page({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  await requireMe(); const { day: t } = await rpc<Today>("get_today"); const today = t.date; const sp = (await searchParams).day; const day = valid(typeof sp === "string" ? sp : undefined) ?? today;
  const month = startOfMonth(day); const count = daysInMonth(day); const db = await serverClient();
  const [rows, tasksRes] = await Promise.all([progressBetween(month, addDays(month, count - 1)), db.from("tasks").select(TASK_COLUMNS).eq("due_date", day).order("completed").order("created_at").limit(100)]);
  const tasks = must(tasksRes) as Task[]; const r = rows.get(day); const inMonth = (m: string) => (m === startOfMonth(today) ? today : m); const past = day < today;
  const nav = "inline-grid size-9 place-items-center rounded-md text-muted hover:bg-hover hover:text-ink max-md:size-11";
  return (
    <>
      <PageHeader title={formatDay(month, { month: "long", year: "numeric" })}>
        {day !== today && <ButtonLink href="/app/calendar" variant="secondary" size="sm" scroll={false}>Today</ButtonLink>}
        <Link href={`?day=${inMonth(addMonths(month, -1))}`} scroll={false} aria-label="Previous month" className={nav}><ChevronLeft className="size-5" /></Link><Link href={`?day=${inMonth(addMonths(month, 1))}`} scroll={false} aria-label="Next month" className={nav}><ChevronRight className="size-5" /></Link>
      </PageHeader>
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div>
          <div aria-hidden className="grid grid-cols-7 pb-2 text-center text-xs text-muted">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d}>{d}</span>)}</div>
          <ol className="grid grid-cols-7 gap-px overflow-hidden rounded-md border bg-line">
            {Array.from({ length: weekday(month) }, (_, i) => <li key={`b${i}`} aria-hidden className="bg-paper" />)}
            {Array.from({ length: count }, (_, i) => { const d = addDays(month, i); const x = rows.get(d); const has = !!x && x.total_tasks > 0; return (
              <li key={d} className="bg-surface"><Link href={`?day=${d}`} scroll={false} aria-current={d === day ? "date" : undefined} className={cn("relative flex aspect-square flex-col justify-between p-1.5 transition-colors duration-150 hover:bg-hover focus-visible:-outline-offset-2 md:aspect-[1/0.85] md:p-2", d === day && "bg-hover")}>
                <span className="sr-only">{formatDay(d, { month: "long", day: "numeric" })}: {describeDay(x, d < today)}</span>
                <span className="flex items-start justify-between"><span aria-hidden className={cn("num grid size-6 place-items-center rounded-full text-sm", d === today && "bg-flame font-bold text-on-flame", d > today && "text-muted")}>{i + 1}</span>{x?.streak_eligible && <Flame aria-hidden className={cn("mt-1 size-3.5 text-flame", x.is_perfect && "fill-flame")} />}</span>
                {has && d <= today && <span className="grid gap-1"><span aria-hidden className="num text-xs text-muted max-md:hidden">{x.completion_pct}%</span><span aria-hidden className="block h-1 overflow-hidden rounded-full bg-heat-0"><span className={cn("block h-full", x.streak_eligible ? "bg-flame" : "bg-lilac")} style={{ width: `${x.completion_pct}%` }} /></span></span>}
                {has && d > today && <span aria-hidden className="num text-xs text-muted">{x.total_tasks}<span className="max-md:hidden"> planned</span></span>}
              </Link></li>); })}
            {Array.from({ length: (7 - ((weekday(month) + count) % 7)) % 7 }, (_, i) => <li key={`a${i}`} aria-hidden className="bg-paper" />)}
          </ol>
          <p className="mt-3 flex items-center gap-4 text-sm text-muted"><span className="flex items-center gap-1.5"><Flame aria-hidden className="size-3.5 text-flame" />Counted</span><span className="flex items-center gap-1.5"><Flame aria-hidden className="size-3.5 fill-flame text-flame" />Perfect day</span></p>
        </div>
        <section aria-label="Day summary" aria-live="polite">
          <h2 className="text-lg font-semibold">{formatDay(day)}</h2>
          {r && r.total_tasks > 0 && day <= today && <><p className="mt-1 text-muted">{r.is_perfect ? "Perfect day" : r.streak_eligible ? "Counted toward your streak" : past ? "Didn't reach the line" : "Still open"}</p><ProgressBar className="mt-4 mb-5" pct={r.completion_pct} threshold={r.threshold} label="Completion" /></>}
          {day <= today && <Stats className="mt-4 mb-5 [&_dd]:text-xl" items={[{ label: "Done", value: `${r?.completed_tasks ?? 0}/${r?.total_tasks ?? 0}` }, { label: "Focus", value: formatFocus(r?.focus_seconds ?? 0) }]} />}
          {tasks.length ? <ul>{tasks.map((k) => <li key={k.id} className="flex items-start gap-2.5 border-b py-2.5 last:border-0"><span className={cn("mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full border-[1.5px] border-line-strong", k.completed && "border-ink bg-flame text-on-flame")}>{k.completed && <Check aria-hidden strokeWidth={3} className="size-3" />}</span><span className={cn("min-w-0 break-words", k.completed && "text-muted")}>{k.title}<span className="sr-only">{k.completed ? ", done" : ", not done"}</span></span></li>)}</ul> : <p className="mt-4 text-muted">{past ? "No tasks were planned." : "Nothing planned yet."}</p>}
        </section>
      </div>
    </>
  );
}
