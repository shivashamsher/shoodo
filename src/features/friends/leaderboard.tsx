"use client";
import { ArrowDown, Flame } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Select } from "@/components/ui/field";
import { formatFocus } from "@/lib/dates";
import type { FriendSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

const METRICS = {
  streak: { label: "Current streak", value: (p: FriendSummary) => p.current ?? 0, show: (v: number) => String(v) },
  week: { label: "This week", value: (p: FriendSummary) => p.week_pct ?? 0, show: (v: number) => `${v}%` },
  today: { label: "Today", value: (p: FriendSummary) => p.today?.pct ?? 0, show: (v: number) => `${v}%` },
  focus: { label: "Focus time", value: (p: FriendSummary) => p.week_focus_seconds ?? 0, show: (v: number) => formatFocus(v) },
  tasks: { label: "Tasks done", value: (p: FriendSummary) => p.week_tasks ?? 0, show: (v: number) => String(v) },
};
type Metric = keyof typeof METRICS;
const KEYS = Object.keys(METRICS) as Metric[];

export function Leaderboard({ people, meId }: { people: FriendSummary[]; meId: string }) {
  const [by, setBy] = useState<Metric>("streak"); const { value } = METRICS[by];
  const rows = people
    .map((p) => ({ p, v: value(p), rank: 1 + people.filter((o) => value(o) > value(p)).length }))
    .sort((a, b) => b.v - a.v || a.p.display_name.localeCompare(b.p.display_name));
  return (
    <>
      <div className="mb-3 flex items-center gap-3 md:hidden"><label htmlFor="sort-by" className="shrink-0 text-sm text-muted">Sort by</label><Select id="sort-by" value={by} onChange={(e) => setBy(e.target.value as Metric)} className="flex-1">{KEYS.map((k) => <option key={k} value={k}>{METRICS[k].label}</option>)}</Select></div>
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">You and your friends, sorted by {METRICS[by].label.toLowerCase()}</caption>
        <thead>
          <tr className="border-b text-sm text-muted">
            <th scope="col" className="w-10 py-2 pl-2 font-normal"><span className="sr-only">Rank</span></th>
            <th scope="col" className="py-2 font-normal">Friend</th>
            {KEYS.map((k) => (
              <th key={k} scope="col" aria-sort={by === k ? "descending" : undefined} className={cn("py-1 text-right font-normal max-md:pr-2", by !== k && "max-md:hidden")}>
                <span className="md:hidden">{METRICS[k].label}</span>
                <button type="button" onClick={() => setBy(k)} className={cn("inline-flex h-8 items-center gap-1 rounded-sm px-1.5 transition-colors duration-150 hover:text-ink max-md:hidden", by === k && "font-medium text-ink")}><ArrowDown aria-hidden className={cn("size-3.5", by !== k && "invisible")} />{METRICS[k].label}</button>
              </th>
            ))}
            <th scope="col" className="py-2 pr-2 text-right font-normal max-md:hidden">Best streak</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ p, v, rank }) => {
            const me = p.id === meId; const hidden = !p.shares_progress;
            return (
              <tr key={p.id} className={cn("border-b", me && "bg-sunken")}>
                {/* No rank until there is something to rank, so nobody is shown as last. */}
                <td className="num py-3 pr-3 pl-2 text-muted">{v > 0 && !hidden ? rank : <><span aria-hidden>–</span><span className="sr-only">Not ranked yet</span></>}</td>
                <th scope="row" className="w-full max-w-0 py-3 pr-3 font-normal md:w-[34%]">
                  <Link href={me ? "/app/profile" : `/app/friends/${p.username}`} className="flex items-center gap-3 underline-offset-4 hover:underline"><Avatar person={p} size={32} /><span className="truncate font-medium">{p.display_name}</span>{me && <span className="shrink-0 rounded-full border border-line-strong/60 px-1.5 text-xs text-muted">You</span>}</Link>
                </th>
                {KEYS.map((k) => (
                  <td key={k} className={cn("num py-3 pr-1.5 text-right whitespace-nowrap max-md:pr-2", by === k ? "font-semibold" : "text-muted max-md:hidden")}>
                    {hidden ? "–" : <span className="inline-flex items-center gap-1">{((k === "today" && p.today?.secured) || (k === "streak" && (p.current ?? 0) > 0)) && <Flame aria-hidden className="size-3.5 text-flame" />}{METRICS[k].show(METRICS[k].value(p))}{k === "today" && p.today?.secured && <span className="sr-only">, streak secured</span>}</span>}
                  </td>
                ))}
                <td className="num py-3 pr-2 text-right text-muted max-md:hidden">{hidden ? "–" : p.best ?? 0}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
