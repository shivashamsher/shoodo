"use client";
import { useRef } from "react";
import { formatDay } from "@/lib/dates";
import { cn, plural } from "@/lib/utils";
import { DayTip, Tip, TipBody, useMarks } from "./chart";
import { dayLabel, focusText, HEAT_CLASS, heatLevel, WEEKS, type Week } from "./summary";

const monthDay = (d: string) => formatDay(d, { month: "short", day: "numeric" });
/**
 * Every day of the last 26 weeks, with weekly completion underneath on the same columns.
 * On narrow screens both scroll together. The scroller is right-to-left so it opens on the
 * most recent weeks without any script.
 */
export function ActivityChart({ weeks, today }: { weeks: Week[]; today: string }) {
  const box = useRef<HTMLDivElement>(null); const days = weeks.flatMap((w) => w.days).filter((d) => !d.future);
  const cells = useMarks(box, "cell", days.length, { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 });
  const points = useMarks(box, "week", WEEKS, { ArrowLeft: -1, ArrowRight: 1 });
  const months = weeks.flatMap((w, i) => { const first = w.days.find((d) => d.date.endsWith("-01")); return first ? [{ i, label: formatDay(first.date, { month: "short" }) }] : []; });
  if ((months[0]?.i ?? WEEKS) >= 3) months.unshift({ i: 0, label: formatDay(weeks[0].from, { month: "short" }) });
  const end = weeks.findLastIndex((w) => w.pct !== null); const hasTrend = weeks.filter((w) => w.pct !== null).length > 1;
  const path = weeks.map((w, i) => (w.pct === null ? "" : `${weeks[i - 1]?.pct == null ? "M" : "L"}${i + 0.5} ${100 - w.pct}`)).join("");
  const alone = (i: number) => weeks[i].pct !== null && weeks[i - 1]?.pct == null && weeks[i + 1]?.pct == null;
  const active = points.at && weeks[points.at.i]; const col = (i: number) => `calc(var(--p) * ${i})`;
  return (
    <div ref={box} className="relative [container-type:inline-size]">
      <div className="grid grid-cols-[2.5rem_minmax(0,1fr)]" style={{ "--p": `clamp(24px, calc((100cqi - 2.5rem) / ${WEEKS}), 26px)` } as React.CSSProperties}>
        <div aria-hidden className="num text-xs text-muted">
          <div className="h-6" />
          {["Mon", "", "Wed", "", "Fri", "", ""].map((l, i) => <div key={i} className="flex h-(--p) items-center">{l}</div>)}
          {hasTrend && <div className="relative mt-12 h-24">{[100, 50, 0].map((t) => <span key={t} className="absolute translate-y-1/2" style={{ bottom: `${t}%` }}>{t}%</span>)}</div>}
        </div>
        <div dir="rtl" className="-mx-1 overflow-x-auto overflow-y-hidden px-1 pb-3" onScroll={() => { cells.follow(); points.follow(); }}>
          <div dir="ltr" className="mr-auto" style={{ width: col(WEEKS) }}>
            <div aria-hidden className="relative h-6 text-xs text-muted">{months.map((m) => <span key={m.i} className="absolute" style={{ left: col(m.i) }}>{m.label}</span>)}</div>
            <div role="group" aria-label="Every day, last 26 weeks. Use the arrow keys to move between days." {...cells.area} className="grid grid-flow-col" style={{ gridTemplateRows: "repeat(7, var(--p))", gridAutoColumns: "var(--p)" }}>
              {days.map((d, i) => (
                <button key={d.date} {...cells.mark(i)} aria-label={dayLabel(d, today)} className="group grid cursor-default place-items-start content-center outline-none">
                  <span data-cap className={cn("size-[calc(var(--p)-4px)] rounded-[4px] ring-ink ring-offset-1 ring-offset-paper forced-color-adjust-none group-hover:ring-2 group-focus-visible:ring-2", HEAT_CLASS[heatLevel(d)])} />
                </button>
              ))}
            </div>
            {hasTrend && <>
              <div className="flex h-12 items-center"><span className="sticky left-0 text-sm font-medium">Completion by week</span></div>
              <div role="group" aria-label="Completion by week. Use the arrow keys to move between weeks." {...points.area} className="relative mb-1.5 h-24">
                {[0, 50, 100].map((t) => <span key={t} aria-hidden className={cn("absolute inset-x-0 h-px", t ? "bg-line" : "bg-line-strong")} style={{ bottom: `${t}%` }} />)}
                <svg aria-hidden viewBox={`0 0 ${WEEKS} 100`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full overflow-visible"><path d={path} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="stroke-ink" /></svg>
                {weeks.map((w, i) => { const on = points.at?.i === i; return (
                  <button key={w.from} {...points.mark(i)} aria-label={`Week of ${monthDay(w.from)}${i === WEEKS - 1 ? ", so far" : ""}: ${w.pct === null ? "no tasks" : `${w.pct}%, ${w.completed} of ${plural(w.total, "task")}, ${plural(w.secured, "day")} secured`}${w.focus ? `. ${focusText(w)}` : ""}`} className="absolute inset-y-0 cursor-default rounded-sm" style={{ left: col(i), width: "var(--p)" }}>
                    {on && <span className="absolute inset-y-0 left-1/2 w-px bg-line-strong" />}
                    <span data-cap className={cn("absolute left-1/2 size-2 -translate-x-1/2 translate-y-1/2 rounded-full bg-ink ring-2 ring-paper forced-color-adjust-none", w.pct === null || !(on || i === end || alone(i)) ? "opacity-0" : "")} style={{ bottom: `${w.pct ?? 100}%` }} />
                  </button>
                ); })}
                <span aria-hidden className={cn("num pointer-events-none absolute rounded-sm bg-paper/85 px-1 text-sm font-semibold", (weeks[end].pct ?? 0) > 70 ? "translate-y-full" : "")} style={{ right: `calc(var(--p) * ${WEEKS - 1 - end})`, bottom: `calc(${weeks[end].pct}% ${(weeks[end].pct ?? 0) > 70 ? "-" : "+"} 8px)` }}>{weeks[end].pct}%</span>
              </div>
            </>}
          </div>
        </div>
      </div>
      {!hasTrend && <p className="mt-2 text-sm text-muted">Your weekly trend appears here once you have two weeks of tasks.</p>}
      <Tip at={cells.at}>{cells.at && <DayTip d={days[cells.at.i]} today={today} />}</Tip>
      <Tip at={points.at}>{active && <TipBody value={active.pct === null ? "No tasks" : `${active.pct}%`} when={`${monthDay(active.from)} week`} lines={[active.total > 0 && `${active.completed} of ${plural(active.total, "task")}`, active.total > 0 && `${plural(active.secured, "day")} secured`, active.focus > 0 && focusText(active)]} />}</Tip>
    </div>
  );
}
