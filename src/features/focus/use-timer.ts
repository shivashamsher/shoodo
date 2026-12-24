"use client";
import { useCallback, useEffect, useEffectEvent, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { friendlyError } from "@/lib/errors";
import { browserRpc } from "@/lib/supabase/client";
import type { TimerState } from "@/lib/types";
import { clockParts, SESSION_LABEL, TimerController, type Completion, type TimerAction, type TimerConfig, type TimerNet, type TimerView } from "./timer";

const net: TimerNet = {
  command: (id, action, revision, c) => browserRpc<TimerState>("timer_command", { p_timer: id, p_action: action, p_revision: revision, ...(c && { p_type: c.type, p_focus_min: c.focus, p_break_min: c.break, p_long_min: c.long }) }),
  checkin: (id) => browserRpc<TimerState>("timer_checkin", { p_timer: id }),
};

export type Timer = {
  view: TimerView; command: (action: TimerAction, config?: TimerConfig) => Promise<void>; dismiss: () => void;
  apply: (next: TimerState) => void; checkin: () => Promise<boolean>; serverNow: () => number;
};

/** A live view of one server timer, solo or shared. */
export function useTimer(initial: TimerState, onComplete?: (c: Completion) => void): Timer {
  const [ctl] = useState(() => new TimerController(initial, net));
  const view = useSyncExternalStore(ctl.subscribe, ctl.getView, ctl.getFirstView);
  const completed = useEffectEvent((c: Completion) => onComplete?.(c));
  useEffect(() => {
    ctl.start((c) => completed(c));
    const wake = () => { if (document.visibilityState === "visible") void ctl.checkin(); };
    document.addEventListener("visibilitychange", wake); window.addEventListener("online", wake);
    return () => { ctl.stop(); document.removeEventListener("visibilitychange", wake); window.removeEventListener("online", wake); };
  }, [ctl]);
  const command = useCallback(async (action: TimerAction, config?: TimerConfig) => {
    try { await ctl.command(action, config); } catch (e) { toast.error(friendlyError(e)); }
  }, [ctl]);
  const [stable] = useState(() => ({ dismiss: () => ctl.dismiss(), apply: (t: TimerState) => ctl.apply(t), checkin: () => ctl.checkin(), serverNow: ctl.serverNow }));
  return { view, command, ...stable };
}

/** Puts the countdown in the browser tab, where people look while working elsewhere. */
export function useTimerTitle({ timer, remaining, completed }: TimerView, base: string) {
  const [m, s] = clockParts(remaining); const kind = SESSION_LABEL[timer.session_type];
  const title = timer.status === "running" ? `${m}:${s} ${kind}` : timer.status === "paused" ? `Paused ${m}:${s}` : completed ? (completed.type === "focus" ? "Done! Focus complete" : "Break's over") : base;
  useEffect(() => { document.title = `${title} · SHOODO`; }, [title]);
  useEffect(() => () => { document.title = `${base} · SHOODO`; }, [base]);
}
