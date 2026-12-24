"use client";
import { ArrowRight, Flame, Timer } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button, ButtonLink } from "@/components/ui/button";
import { Confetti } from "@/components/ui/confetti";
import { ProgressBar } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/states";
import { formatDay } from "@/lib/dates";
import { computeDay } from "@/lib/progress";
import { useFreshDay } from "@/lib/use-fresh-day";
import { CATEGORIES, type Task, type Today } from "@/lib/types";
import { cn, plural } from "@/lib/utils";
import { CATEGORY_LABEL } from "./labels";
import { AddFab, QuickAdd } from "./quick-add";
import { TaskRow } from "./task-row";
import { useTasks } from "./use-tasks";
export function TodayView({ data, due, overdue, greeting, timezone }: { data: Today; due: Task[]; overdue: Task[]; greeting: string; timezone: string }) {
  const { date, threshold } = data.day; useFreshDay(date, timezone); const all = useTasks([...due, ...overdue], date);
  const today = all.tasks.filter((t) => t.due_date === date); const late = all.tasks.filter((t) => t.due_date !== null && t.due_date < date && !t.completed);
  const done = today.filter((t) => t.completed).length; const d = computeDay(today.length, done, threshold);
  // Streak shown with the pending change applied: today adds one only while it is secured.
  const streak = data.streak.current + Number(d.secured) - Number(data.day.secured);
  const { perfect, secured } = d; const planned = today.length; const was = useRef({ perfect, secured }); const [party, setParty] = useState(0);
  useEffect(() => {
    if ((perfect && !was.current.perfect) || (secured && !was.current.secured)) setParty((n) => n + 1);
    if (perfect && !was.current.perfect && planned > 1) toast("💯 Perfect day!", { description: "Everything you planned is done." });
    else if (secured && !was.current.secured) toast("🔥 Streak secured!", { description: `${plural(streak, "day")} and counting.` });
    was.current = { perfect, secured };
  }, [perfect, secured, planned, streak]);
  const open = today.filter((t) => !t.completed); const next = open.find((t) => t.id === data.focus_task_id) ?? open.find((t) => !t.id.startsWith("tmp-"));
  const cats = CATEGORIES.map((c) => ({ c, total: today.filter((t) => t.category === c).length, done: today.filter((t) => t.category === c && t.completed).length })).filter((x) => x.total);
  const status = today.length === 0 ? "Plan a task to start today's count" : d.perfect ? "💯 Perfect day!" : d.secured ? "🔥 Streak secured!" : `${plural(d.needed, "more task")} to secure your streak`;
  return (
    <>
      <header className="mb-6"><h1 className="text-2xl font-semibold md:text-3xl">{greeting}</h1><p className="text-muted">{formatDay(date)}</p></header>
      <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_14rem]">
        <div>
          <section aria-label="Today's progress" className="mb-8">
            <div className="flex items-end gap-4">
              <p className={cn("num font-display text-[clamp(4.5rem,14vw,7rem)] leading-[0.85] font-semibold tracking-[-0.03em] transition-colors duration-300", d.secured && "text-ember")}>{d.pct}<span className="text-[0.45em] font-bold tracking-normal">%</span></p>
              <p className="num pb-1 text-muted"><span className="font-semibold text-ink">{done} of {today.length}</span> done</p>
            </div>
            <div className="relative mt-5">{party > 0 && <Confetti key={party} className="bottom-6" style={{ left: `${Math.min(threshold, 92)}%` }} />}<ProgressBar pct={d.pct} threshold={threshold} size="lg" flag label="Today's completion" /></div>
            <div className="mt-4 flex min-h-10 items-center justify-between gap-3"><p aria-live="polite" className="text-lg leading-snug font-semibold">{status}</p>{next && <ButtonLink href={`/app/focus?task=${next.id}`} variant="secondary" size="sm" aria-label={`Start focus on ${next.title}`} className="lg:hidden"><Timer />Focus</ButtonLink>}</div>
          </section>
          {late.length > 0 && <Overdue tasks={late} move={(t) => all.row.onMove(t, date)} />}
          <section aria-label="Today's tasks" aria-busy={all.saving}>
            <QuickAdd date={date} onAdd={all.add} />
            {today.length ? <ul className="mt-2">{today.map((t) => <TaskRow key={t.id} task={t} today={date} showDate={false} focused={t.id === data.focus_task_id} {...all.row} />)}</ul>
              : <EmptyState title="Nothing planned yet." body={`Add what you should do today. Finish ${threshold}% of it and the day counts.`} action={<Button className="md:hidden" onClick={all.openCreate}>Add your first task</Button>} />}
          </section>
        </div>
        <aside aria-label="Summary" className="grid content-start gap-8 max-lg:order-last sm:max-lg:grid-cols-3">
          <Link href="/app/streak" className="group block rounded-md"><p className="text-sm text-muted">Streak</p><p className="num flex items-center gap-1.5 text-3xl font-semibold"><Flame aria-hidden className={cn("size-6", d.secured ? "fill-flame text-flame" : "text-line-strong")} />{plural(streak, "day")}</p><p className="mt-0.5 text-sm text-muted group-hover:text-ink">Best {data.streak.best < streak ? streak : data.streak.best}</p></Link>
          {next && <div><p className="text-sm text-muted">Focus next</p><p className="mt-0.5 line-clamp-2 font-medium break-words">{next.title}</p><ButtonLink href={`/app/focus?task=${next.id}`} size="sm" className="mt-3">Start focus<ArrowRight /></ButtonLink></div>}
          {cats.length > 0 && <div><p className="mb-2 text-sm text-muted">Categories</p><ul className="grid gap-2.5 text-sm">{cats.map((x) => <li key={x.c}><span className="mb-1 flex justify-between"><span>{CATEGORY_LABEL[x.c]}</span><span className="num text-muted">{x.done}/{x.total}</span></span><span aria-hidden className="block h-2 overflow-hidden rounded-full bg-heat-0"><span className="block h-full rounded-full bg-lilac transition-[width] duration-300" style={{ width: `${(x.done / x.total) * 100}%` }} /></span></li>)}</ul></div>}
        </aside>
      </div>
      <AddFab onClick={all.openCreate} />{all.dialogs}
    </>
  );
}
function Overdue({ tasks, move }: { tasks: Task[]; move: (t: Task) => void }) {
  return (
    <details className="mb-5 rounded-md bg-sunken px-3.5">
      <summary className="flex min-h-11 items-center justify-between gap-3 text-sm"><span className="font-medium">{plural(tasks.length, "task")} left from earlier</span><span className="text-muted">Review</span></summary>
      <ul className="border-t pb-2">{tasks.map((t) => <li key={t.id} className="flex min-h-11 items-center justify-between gap-3 text-sm"><span className="min-w-0 truncate">{t.title}</span><Button size="sm" variant="ghost" className="hover:bg-paper" aria-label={`Move ${t.title} to today`} onClick={() => move(t)}>Move to today</Button></li>)}</ul>
    </details>
  );
}
