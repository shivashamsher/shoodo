"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatDay, formatFocus } from "@/lib/dates";
import { cn, plural } from "@/lib/utils";
import { dayStatus, focusText, type DayPoint, type Week } from "./summary";

type At = { i: number; x: number; y: number };
/**
 * Hover, touch and keyboard for a set of chart marks. The set is a single tab stop: arrow
 * keys move between marks, and focus shows exactly what hover shows. `box` is the
 * positioned element the tooltip lives in.
 */
export function useMarks(box: React.RefObject<HTMLDivElement | null>, name: string, count: number, keys: Record<string, number>) {
  const [at, setAt] = useState<At | null>(null); const [stop, setStop] = useState(count - 1);
  const find = (i: number) => box.current?.querySelector<HTMLElement>(`[data-mark="${name}-${i}"]`);
  const show = (i: number) => {
    const el = find(i); if (!el || !box.current) return;
    const m = (el.querySelector("[data-cap]") ?? el).getBoundingClientRect(); const b = box.current.getBoundingClientRect();
    setAt({ i, x: m.left + m.width / 2 - b.left, y: m.top - b.top });
  };
  return {
    at,
    follow: () => { if (at) show(at.i); },
    mark: (i: number) => ({ type: "button" as const, "data-mark": `${name}-${i}`, tabIndex: i === stop ? 0 : -1, onPointerEnter: () => show(i), onClick: () => show(i), onFocus: () => { setStop(i); show(i); } }),
    area: {
      onPointerLeave: (e: React.PointerEvent) => { if (e.pointerType === "mouse") setAt(null); },
      onBlur: (e: React.FocusEvent) => { if (!e.currentTarget.contains(e.relatedTarget)) setAt(null); },
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === "Escape") { setAt(null); return; }
        const to = e.key === "Home" ? 0 : e.key === "End" ? count - 1 : e.key in keys ? stop + keys[e.key] : -1;
        if (to < 0 || to >= count) return;
        e.preventDefault(); const el = find(to);
        el?.focus({ preventScroll: true }); el?.scrollIntoView({ block: "nearest", inline: "nearest" }); show(to);
      },
    },
  };
}
export function Tip({ at, children }: { at: At | null; children: React.ReactNode }) {
  if (!at) return null;
  return <div aria-hidden className="pointer-events-none absolute z-20 w-48 -translate-x-1/2 -translate-y-full rounded-md bg-ink px-3 py-2 text-sm text-paper shadow-lg shadow-black/15" style={{ left: `clamp(6rem, ${at.x}px, calc(100% - 6rem))`, top: at.y - 8 }}>{children}</div>;
}
export function TipBody({ value, when, lines }: { value: string; when: string; lines: (string | false)[] }) {
  return <><p className="flex items-baseline justify-between gap-2"><strong className="text-base font-semibold">{value}</strong><span className="opacity-80">{when}</span></p>{lines.filter(Boolean).map((l) => <p key={String(l)} className="opacity-80">{l}</p>)}</>;
}
export const DayTip = ({ d, today }: { d: DayPoint; today: string }) => (
  <TipBody value={d.total ? `${d.pct}%` : "No tasks"} when={formatDay(d.date, { weekday: "short", month: "short", day: "numeric" })} lines={[d.total > 0 && `${d.completed} of ${plural(d.total, "task")}`, d.total > 0 && dayStatus(d, today), d.focus > 0 && focusText(d)]} />
);

/** A titled chart that can always be read as a table instead. */
export function Figure({ title, table, children }: { title: string; table: React.ReactNode; children: React.ReactNode }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <figure className="min-w-0">
      <figcaption className="mb-4 flex items-center justify-between gap-4"><h2 className="font-semibold">{title}</h2><Button variant="ghost" size="sm" className="-my-1.5 -mr-3" onClick={() => setAsTable(!asTable)}>{asTable ? "Show chart" : "Show table"}</Button></figcaption>
      {asTable ? table : children}
    </figure>
  );
}
export function Legend({ items }: { items: { label: string; className: string }[] }) {
  return <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">{items.map((i) => <li key={i.label} className="flex items-center gap-1.5"><span aria-hidden className={cn("size-3 rounded-[3px] forced-color-adjust-none", i.className)} />{i.label}</li>)}</ul>;
}

const Cells = ({ d }: { d: { total: number; completed: number; pct: number | null; focus: number; pomodoros: number; threshold?: number } }) => (
  <><td>{d.total ? `${d.completed} of ${d.total}` : "None"}</td><td>{d.total ? `${d.pct}%` : ""}</td><td>{d.total && d.threshold ? `${d.threshold}%` : ""}</td><td>{d.focus ? formatFocus(d.focus) : ""}</td><td>{d.pomodoros || ""}</td></>
);
const short = (d: string) => formatDay(d, { weekday: "short", month: "short", day: "numeric" });
export function DayTable({ label, days, weeks }: { label: string; days?: DayPoint[]; weeks?: Week[] }) {
  const row = (d: DayPoint) => <tr key={d.date}><th scope="row">{short(d.date)}</th><Cells d={d} /></tr>;
  return (
    <div role="region" aria-label={label} tabIndex={0} className="max-h-96 overflow-auto rounded-md border">
      <table className="num w-full text-left text-sm [&_td]:px-2 [&_td]:py-1.5 [&_td]:whitespace-nowrap [&_th]:px-2 [&_th]:py-1.5 [&_th]:font-normal [&_th]:whitespace-nowrap [&_tr]:border-b [&_tr:last-child]:border-0">
        <caption className="sr-only">{label}</caption>
        <thead className="sticky top-0 bg-sunken text-muted"><tr>{["Day", "Tasks", "Done", "Line", "Focus", "Pomodoros"].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        {days && <tbody>{days.filter((d) => !d.future).map(row)}</tbody>}
        {weeks?.filter((w) => w.total || w.focus).reverse().map((w) => (
          <tbody key={w.from} className="border-b last:border-0">
            <tr className="bg-sunken/60 [&>*]:font-medium"><th scope="rowgroup" className="font-medium!">Week of {formatDay(w.from, { month: "short", day: "numeric" })}</th><Cells d={w} /></tr>
            {w.days.filter((d) => d.total || d.focus).map(row)}
          </tbody>
        ))}
      </table>
    </div>
  );
}
