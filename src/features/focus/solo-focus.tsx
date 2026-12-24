"use client";
import { DoorOpen } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { formatFocus } from "@/lib/dates";
import type { SoundId, TimerState } from "@/lib/types";
import { plural } from "@/lib/utils";
import { FocusTaskPicker, useFocusTask, type FocusTask } from "./focus-task";
import { PomodoroTimer } from "./pomodoro-timer";
import { engine } from "./sound/engine";
import { SoundBar, useSoundscape } from "./sound/sound-bar";
import { useTimer, useTimerTitle } from "./use-timer";

export function SoloFocus({ initial, userId, tasks, saved, preselect, today, pomodoros, seconds }: { initial: TimerState; userId: string; tasks: FocusTask[]; saved: string | null; preselect: string | null; today: string; pomodoros: number; seconds: number }) {
  const [extra, setExtra] = useState({ pomodoros: 0, seconds: 0 });
  const timer = useTimer(initial, (c) => { engine.chime(); if (c.type === "focus") setExtra((e) => ({ pomodoros: e.pomodoros + 1, seconds: e.seconds + c.seconds })); });
  const focus = useFocusTask(userId, tasks, saved, today, preselect); useTimerTitle(timer.view, "Focus");
  const [sound, setSound] = useState<{ id: SoundId; playing: boolean }>({ id: "rain", playing: false });
  useSoundscape(sound.id, sound.playing, null, () => 0);
  const n = pomodoros + extra.pomodoros;
  return (
    <div className="flex min-h-[calc(100dvh-11rem)] flex-col md:min-h-[calc(100dvh-7rem)]">
      <h1 className="sr-only">Focus</h1>
      <div className="grid flex-1 place-items-center py-6"><PomodoroTimer timer={timer} task={focus.task} onTaskDone={() => void focus.complete()}><FocusTaskPicker focus={focus} /></PomodoroTimer></div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t pt-4">
        <SoundBar sound={sound.id} playing={sound.playing} onChange={(id, playing) => setSound({ id, playing })} />
        <p className="num text-sm text-muted">{n || extra.seconds + seconds ? `Today: ${plural(n, "Pomodoro")}, ${formatFocus(seconds + extra.seconds)} focused` : "No focus time yet today"}</p>
        <Link href="/app/study-rooms" className="flex min-h-11 items-center gap-2 text-sm font-medium underline-offset-4 hover:underline"><DoorOpen aria-hidden className="size-4" />Focus with friends</Link>
      </div>
    </div>
  );
}
