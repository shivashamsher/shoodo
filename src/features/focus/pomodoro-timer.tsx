"use client";
import { Pause, Play, SlidersHorizontal, Square } from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field, Input, Segmented } from "@/components/ui/field";
import type { SessionType } from "@/lib/types";
import { cn } from "@/lib/utils";
import { engine } from "./sound/engine";
import { clockParts, SESSION_LABEL } from "./timer";
import type { Timer } from "./use-timer";

const TYPES = (["focus", "short_break", "long_break"] as const).map((value) => ({ value, label: SESSION_LABEL[value] }));
const PRESETS = [{ value: "25-5", label: "25 / 5" }, { value: "50-10", label: "50 / 10" }, { value: "custom", label: "Custom" }] as const;

/** Each character sits in its own fixed cell, so the clock never shifts as digits change. */
function Clock({ ms }: { ms: number }) {
  const [m, s] = clockParts(ms); const chars = [...m, ":", ...s];
  return (
    <div role="timer" aria-label={`${Number(m)} minutes ${Number(s)} seconds left`} className="@container w-full">
      <div className="flex justify-center font-display leading-[0.95] font-semibold" style={{ fontSize: `min(${m.length > 2 ? 27 : 33}cqi, 13rem, 24vh)` }}>
        {chars.map((c, i) => <span key={i} className={cn("inline-block text-center", c === ":" ? "w-[0.32em] -translate-y-[0.07em]" : "w-[0.62em]")}>{c}</span>)}
      </div>
    </div>
  );
}

/** The one timer used everywhere. In a room every control acts for everyone. */
export function PomodoroTimer({ timer: { view, command, dismiss }, task, onTaskDone, children }: { timer: Timer; task: { title: string } | null; onTaskDone: () => void; children?: React.ReactNode }) {
  const { timer, remaining, busy, completed } = view; const shared = timer.room_id !== null; const focus = timer.session_type === "focus";
  const [editing, setEditing] = useState(false); const [ending, setEnding] = useState(false);
  const idle = timer.status === "idle"; const preset = `${timer.focus_min}-${timer.break_min}`; const isPreset = PRESETS.some((p) => p.value === preset);
  const done = timer.focus_count % 4; const elapsed = 100 - (remaining / (timer.duration_s * 1000)) * 100;
  const start = () => { void engine.unlock(); void command("start"); };
  const minutes = completed ? Math.round(completed.seconds / 60) : 0;

  return (
    <section aria-label="Timer" className="mx-auto flex w-full max-w-2xl flex-col items-center">
      {completed ? (
        <div role="status" className="flex w-full animate-rise flex-col items-center py-6 text-center">
          {completed.type === "focus" ? <>
            <p className="text-[clamp(2rem,7vw,4rem)] leading-[1.05] font-bold tracking-tight">{minutes} {minutes === 1 ? "MINUTE" : "MINUTES"}. DONE. <span className="inline-block animate-pop">🔥</span></p>
            <p className="mt-3 text-lg text-muted">Focus session completed</p>
            {task && <p className="mt-5 flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-2"><span className="min-w-0 break-words">Finished “{task.title}”?</span><Button size="sm" variant="secondary" onClick={onTaskDone}>Mark it done</Button></p>}
          </> : <><p className="text-[clamp(2rem,7vw,4rem)] leading-[1.05] font-bold tracking-tight">Break’s over</p><p className="mt-3 text-lg text-muted">Ready when you are.</p></>}
          <div className="mt-8 flex flex-wrap justify-center gap-2">
            <Button size="lg" onClick={start} disabled={busy}><Play aria-hidden />{focus ? "Start focus" : `Start ${timer.duration_s / 60}-minute break`}</Button>
            <Button size="lg" variant="ghost" onClick={dismiss}>Not yet</Button>
          </div>
        </div>
      ) : <>
        <div className="flex min-h-11 flex-wrap items-center justify-center gap-x-4 gap-y-2">
          {idle ? <Segmented label="Session type" options={TYPES} value={timer.session_type} onChange={(type: SessionType) => void command("configure", { type })} />
            : <p className="text-lg font-medium">{SESSION_LABEL[timer.session_type]}{timer.status === "paused" && <span className="text-muted">, paused</span>}</p>}
          <span role="img" aria-label={`${done} of 4 focus sessions before a long break`} title={`${done} of 4 before a long break`} className="flex gap-1.5">{[0, 1, 2, 3].map((i) => <span key={i} className={cn("h-1.5 w-4 rounded-full", i < done ? "bg-flame" : "bg-line-strong/40")} />)}</span>
        </div>
        <div className={cn("mt-4 w-full transition-opacity duration-300", timer.status === "paused" && "opacity-55")}><Clock ms={remaining} /></div>
        <div aria-hidden className="relative mt-5 h-2 w-full max-w-lg rounded-full bg-heat-0"><div className={cn("h-full rounded-full", focus ? "bg-flame" : "bg-lilac", timer.status === "running" && "transition-[width] duration-1000 ease-linear")} style={{ width: `${elapsed}%` }} /><span className="absolute -inset-y-1 right-0 w-0.5 rounded-full bg-line-strong" /></div>
        {children && <div className="mt-6 w-full max-w-lg">{children}</div>}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {idle && <Button size="lg" onClick={start} disabled={busy}><Play aria-hidden />{focus ? "Start focus" : "Start break"}</Button>}
          {timer.status === "running" && <Button size="lg" variant="secondary" onClick={() => void command("pause")} disabled={busy}><Pause aria-hidden />Pause</Button>}
          {timer.status === "paused" && <Button size="lg" onClick={() => { void engine.unlock(); void command("resume"); }} disabled={busy}><Play aria-hidden />Resume</Button>}
          {!idle && <Button size="lg" variant="ghost" onClick={() => (shared && focus ? setEnding(true) : void command("stop"))} disabled={busy}><Square aria-hidden />{focus ? "End early" : "Skip break"}</Button>}
        </div>
        {idle && <div className="mt-6 flex items-center gap-1">
          <Segmented label="Focus and break length" options={PRESETS} value={isPreset ? (preset as "25-5") : "custom"} onChange={(v) => { if (v === "custom") setEditing(true); else { const [f, b] = v.split("-").map(Number); void command("configure", { focus: f, break: b, long: b * 3 }); } }} />
          {!isPreset && <><span className="num ml-2 text-sm text-muted">{timer.focus_min} / {timer.break_min}</span><IconButton label="Change custom lengths" onClick={() => setEditing(true)}><SlidersHorizontal /></IconButton></>}
        </div>}
      </>}
      <Dialog open={editing} onOpenChange={setEditing} title="Custom lengths" description={shared ? "Changes the timer for everyone in the room." : undefined}>
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); const n = (k: string) => Number(f.get(k)); void command("configure", { focus: n("focus"), break: n("break"), long: n("long") }); setEditing(false); }}>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Focus">{(a) => <Input {...a} name="focus" type="number" inputMode="numeric" min={1} max={180} required defaultValue={timer.focus_min} />}</Field>
            <Field label="Short break">{(a) => <Input {...a} name="break" type="number" inputMode="numeric" min={1} max={60} required defaultValue={timer.break_min} />}</Field>
            <Field label="Long break">{(a) => <Input {...a} name="long" type="number" inputMode="numeric" min={1} max={60} required defaultValue={timer.long_break_min} />}</Field>
          </div>
          <p className="text-sm text-muted">Minutes. A long break follows every fourth focus session.</p>
          <Button type="submit" className="justify-self-end">Save lengths</Button>
        </form>
      </Dialog>
      <ConfirmDialog open={ending} onOpenChange={setEnding} title="End this session for everyone?" body="Minutes already focused still count, but this won’t count as a finished Pomodoro." confirm="End session" onConfirm={() => void command("stop")} />
    </section>
  );
}
