"use client";
import Link from "next/link";
import { useState } from "react";
import { Segmented } from "@/components/ui/field";
import { ProgressBar } from "@/components/ui/progress";
import { formatDay, formatFocus } from "@/lib/dates";
import type { ProgressRow, Today } from "@/lib/types";
import { plural } from "@/lib/utils";
import { ActivityChart } from "./activity-chart";
import { DayTable, Figure, Legend } from "./chart";
import { CompletionChart } from "./completion-chart";
import { fillDays, HEAT_CLASS, HEAT_LABEL, lastWeeks, period, RANGES, totals, type Range } from "./summary";

const Numbers = ({ items }: { items: [label: string, value: React.ReactNode][] }) => (
  <dl>{items.map(([label, value]) => <div key={label} className="flex items-baseline justify-between gap-4 border-b py-2.5 last:border-0"><dt className="text-muted">{label}</dt><dd className="num font-semibold">{value}</dd></div>)}</dl>
);
const split = "grid gap-x-12 gap-y-8 xl:grid-cols-[13rem_minmax(0,1fr)]";

export function ProgressView({ rows, day, streak, initial }: { rows: ProgressRow[]; day: Today["day"]; streak: Today["streak"]; initial: Range }) {
  const [range, setRange] = useState(initial); const p = period(range, day.date);
  const days = fillDays(rows, p.from, p.days, day.date, day.threshold); const t = totals(days); const before = totals(fillDays(rows, p.prevFrom, p.prevDays, day.date, day.threshold));
  const weeks = lastWeeks(rows, day.date, day.threshold); const name = range === "today" ? "Today" : range === "week" ? "This week, day by day" : `${formatDay(day.date, { month: "long" })}, day by day`;
  const choose = (r: Range) => { setRange(r); window.history.replaceState(null, "", r === "week" ? "/app/progress" : `/app/progress?range=${r}`); };
  return (
    <>
      <Segmented label="Time range" options={RANGES} value={range} onChange={choose} className="mb-8" />
      <section aria-label={RANGES.find((r) => r.value === range)?.label} className={split}>
        <div>
          <p className="text-6xl leading-none font-semibold tracking-tight" data-testid="completion-rate">{t.pct === null ? "0%" : `${t.pct}%`}</p>
          <p className="mt-2 text-muted">{t.pct === null ? "Nothing planned yet" : "completion rate"}</p>
          {before.pct !== null && <p className="text-muted">{p.previous}: {before.pct}%</p>}
          <div className="mt-5"><Numbers items={[
            ["Tasks completed", t.total ? `${t.completed} of ${t.total}` : "0"], ...(range === "today" ? [] : [["Days secured", t.planned ? `${t.secured} of ${t.planned}` : "0"] as [string, string]]),
            ["Focus time", formatFocus(t.focus)], ["Pomodoros", t.pomodoros],
          ]} /></div>
        </div>
        {range === "today" ? (
          <div className="self-center"><ProgressBar pct={day.pct} threshold={day.threshold} size="lg" label="Today's completion" />
            <p className="mt-4 text-lg font-medium">{!day.total ? <>Nothing planned yet. <Link href="/app/today" className="underline underline-offset-4">Plan today</Link></> : day.perfect ? "💯 Perfect day!" : day.secured ? "🔥 Streak secured!" : `${plural(day.needed, "more task")} to secure your streak`}</p>
            <p className="text-muted">Your line is {day.threshold}%.</p></div>
        ) : (
          <Figure title={name} table={<DayTable label={name} days={days} />}>
            <CompletionChart key={range} days={days} today={day.date} />
            <div className="mt-4"><Legend items={[{ label: "Secured", className: "bg-flame" }, { label: "Below your line", className: "bg-lilac" }]} /></div>
          </Figure>
        )}
      </section>
      <section aria-label="Last 26 weeks" className={`${split} mt-12 border-t pt-8`}>
        <div><h2 className="mb-1 font-semibold">Streak</h2><Numbers items={[["Current streak", plural(streak.current, "day")], ["Best streak", plural(streak.best, "day")], ["Perfect days", streak.perfect_days]]} /></div>
        <Figure title="Last 26 weeks" table={<DayTable label="Last 26 weeks" weeks={weeks} />}>
          <div className="mb-3"><Legend items={HEAT_LABEL.map((label, i) => ({ label, className: HEAT_CLASS[i] }))} /></div>
          <ActivityChart weeks={weeks} today={day.date} />
        </Figure>
      </section>
    </>
  );
}
