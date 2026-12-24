"use client";
import { useRef } from "react";
import { formatDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { DayTip, Tip, useMarks } from "./chart";
import { dayLabel, type DayPoint } from "./summary";

/** Completion per day against the line that day had to reach. */
export function CompletionChart({ days, today }: { days: DayPoint[]; today: string }) {
  const box = useRef<HTMLDivElement>(null); const past = days.filter((d) => !d.future); const n = days.length;
  const { at, mark, area } = useMarks(box, "day", past.length, { ArrowLeft: -1, ArrowRight: 1 });
  const line = days.map((d, i) => `${i ? "L" : "M"}${i} ${100 - d.threshold}L${i + 1} ${100 - d.threshold}`).join(""); const last = days[n - 1].threshold;
  return (
    <div ref={box} className="relative">
      <div className="grid grid-cols-[minmax(0,1fr)_3.75rem]">
        <div className="relative h-44 sm:h-52">
          {[0, 50, 100].map((t) => <span key={t} aria-hidden className={cn("absolute inset-x-0 h-px", t ? "bg-line" : "bg-line-strong")} style={{ bottom: `${t}%` }} />)}
          <div role="group" aria-label="Completion by day. Use the arrow keys to move between days." {...area} className="absolute inset-0 flex">
            {days.map((d, i) => d.future ? <span key={d.date} className="flex-1" /> : (
              <button key={d.date} {...mark(i)} aria-label={dayLabel(d, today)} className={cn("relative h-full min-w-0 flex-1 cursor-default rounded-sm transition-colors duration-150", at?.i === i && "bg-hover/70")}>
                <span data-cap className={cn("absolute bottom-0 left-1/2 w-[min(1.5rem,64%)] -translate-x-1/2 rounded-t-[4px] forced-color-adjust-none", d.secured ? "bg-flame" : "bg-lilac")} style={{ height: `${d.pct}%`, minHeight: d.total ? 2 : 0 }} />
              </button>
            ))}
          </div>
          <svg aria-hidden viewBox={`0 0 ${n} 100`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full"><path d={line} fill="none" strokeWidth={1.5} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" className="stroke-muted" /></svg>
        </div>
        <div aria-hidden className="num relative text-xs text-muted">
          {[100, 50, 0].filter((t) => Math.abs(t - last) > 8).map((t) => <span key={t} className="absolute left-2 translate-y-1/2" style={{ bottom: `${t}%` }}>{t}%</span>)}
          <span className="absolute left-2 translate-y-1/2 font-semibold whitespace-nowrap text-ink" style={{ bottom: `${last}%` }}>{last}% line</span>
        </div>
        <div aria-hidden className="num flex pt-2 text-xs text-muted">
          {days.map((d, i) => <span key={d.date} className={cn("flex min-w-0 flex-1 justify-center whitespace-nowrap", d.date === today && "font-semibold text-ink")}>{n <= 7 ? formatDay(d.date, { weekday: "short" }) : i % 7 === 0 ? i + 1 : ""}</span>)}
        </div>
      </div>
      <Tip at={at}>{at && <DayTip d={days[at.i]} today={today} />}</Tip>
    </div>
  );
}
