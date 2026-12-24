"use client";
import { Check } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { ProgressBar } from "@/components/ui/progress";
import { daysBetween, formatDay } from "@/lib/dates";
import type { Challenge, Result } from "@/lib/types";
import { joinChallenge, leaveChallenge } from "./actions";
import { goalText, progressText } from "./schema";

const SHOWN = 6;
const md = (d: string) => formatDay(d, { month: "short", day: "numeric" });
export function ChallengeItem({ c, meId }: { c: Challenge; meId: string }) {
  const [pending, start] = useTransition(); const [confirm, setConfirm] = useState(false); const [all, setAll] = useState(false);
  const length = daysBetween(c.starts_on, c.ends_on) + 1; const dayNo = daysBetween(c.starts_on, c.today) + 1; const over = c.today > c.ends_on;
  const members = [...c.members].sort((a, b) => Number(b.id === meId) - Number(a.id === meId)); const alone = members.length === 1;
  const sum = c.members.reduce((n, m) => n + m.progress, 0); const goal = c.target * c.members.length; const pct = (a: number, b: number) => Math.min(100, Math.floor((a * 100) / Math.max(1, b)));
  const run = (work: Promise<Result>, done: string) => start(async () => { const r = await work; if (r.ok) toast.success(done); else toast.error(r.error); });
  const starter = c.members.find((m) => m.id === c.creator_id);
  return (
    <article aria-label={c.name} className="grid gap-x-12 gap-y-5 border-t py-6 xl:grid-cols-[18rem_minmax(0,1fr)]">
      <div>
        <h3 className="text-lg font-semibold">{c.name}</h3>
        <p className="text-muted">{goalText(c.kind, c.target, length)}</p>
        <p className="text-muted">{over ? `Ended ${md(c.ends_on)}` : dayNo < 1 ? `Starts ${md(c.starts_on)}` : dayNo === length ? "Last day" : `Day ${dayNo} of ${length}, ends ${md(c.ends_on)}`}</p>
        {!c.joined && starter && <p className="text-muted">Started by {starter.display_name}</p>}
        <div className="mt-3">{c.joined ? !over && <Button variant="ghost" size="sm" className="-ml-3" disabled={pending} onClick={() => setConfirm(true)}>Leave</Button> : <Button size="sm" disabled={pending} onClick={() => run(joinChallenge(c.id), `You joined ${c.name}`)}>{pending ? "Joining…" : "Join challenge"}</Button>}</div>
      </div>
      <div className="grid content-start gap-4">
        {!alone && <div><p className="mb-2 flex justify-between gap-4"><span className="font-medium">Together</span><span className="num text-muted">{progressText(c.kind, sum, goal)}</span></p><ProgressBar pct={pct(sum, goal)} label={`${c.name}, together`} size="lg" /></div>}
        <ul className="grid gap-3">{(all ? members : members.slice(0, SHOWN)).map((m) => (
          <li key={m.id} className="flex items-center gap-3"><Avatar person={m} size={32} />
            <div className="min-w-0 flex-1"><p className="mb-1.5 flex items-center justify-between gap-4 text-sm"><span className="truncate font-medium">{m.id === meId ? "You" : m.display_name}</span><span className="num flex shrink-0 items-center gap-1 text-muted">{m.completed && <><Check aria-hidden className="size-4 text-good" /><span className="sr-only">Finished: </span></>}{progressText(c.kind, m.progress, c.target)}</span></p>
              <ProgressBar pct={pct(m.progress, c.target)} label={`${m.id === meId ? "Your" : `${m.display_name}'s`} progress in ${c.name}`} size="sm" /></div></li>
        ))}</ul>
        {members.length > SHOWN && !all && <Button variant="ghost" size="sm" className="-ml-3 justify-self-start" onClick={() => setAll(true)}>Show all {members.length}</Button>}
        {alone && c.joined && !over && <p className="text-sm text-muted">Only you so far. Friends can join from their Challenges page.</p>}
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={`Leave ${c.name}?`} body={alone ? "You're the only one in it, so the challenge will be deleted. Your tasks and streak stay as they are." : "Your progress stops counting toward the team. Your tasks and streak stay as they are."} confirm="Leave challenge" onConfirm={() => run(leaveChallenge(c.id), `You left ${c.name}`)} />
    </article>
  );
}
