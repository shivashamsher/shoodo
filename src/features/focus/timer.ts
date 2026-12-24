import type { SessionType, TimerState } from "@/lib/types";

/* ---------------------------------------------------------------- maths */

/** `offset` is what to add to this device's clock to get the server's. */
export type ClockSample = { offset: number; rtt: number };

/** Assumes the server read its clock halfway through the round trip, so the error is at most rtt / 2. */
export const sampleClock = (sentAt: number, receivedAt: number, serverNow: number): ClockSample => ({ offset: Math.round(serverNow - (sentAt + receivedAt) / 2), rtt: receivedAt - sentAt });

/** Keeps the most precise sample, unless the two disagree by more than their error: then the device clock was changed. */
export function betterClock(old: ClockSample | null, next: ClockSample): ClockSample {
  if (!old || next.rtt <= old.rtt) return next;
  return Math.abs(next.offset - old.offset) > (next.rtt + old.rtt) / 2 + 50 ? next : old;
}

/**
 * A first guess from the page itself, before any round trip. The page is always a little old when it
 * arrives, so a device clock slightly ahead of it is simply right. Anything else means the clock is wrong.
 */
export function guessClock(serverNow: number, deviceNow: number): ClockSample {
  const gap = serverNow - deviceNow;
  return { offset: gap <= 0 && gap > -5000 ? 0 : gap, rtt: Infinity };
}

export function remainingMs(t: TimerState, serverNow: number): number {
  const total = t.duration_s * 1000;
  const run = t.status === "running" && t.started_at_ms !== null ? Math.max(0, serverNow - t.started_at_ms) : 0;
  return Math.min(total, Math.max(0, total - t.accumulated_ms - run));
}

/** Rounds up, so a timer reads 25:00 when it starts and 00:00 only when it is over. */
export function clockParts(ms: number): [minutes: string, seconds: string] {
  const s = Math.ceil(ms / 1000);
  return [String(Math.floor(s / 60)).padStart(2, "0"), String(s % 60).padStart(2, "0")];
}

export type Phase = "focus" | "break" | "idle";
export const phaseOf = (t: Pick<TimerState, "status" | "session_type">): Phase => (t.status !== "running" ? "idle" : t.session_type === "focus" ? "focus" : "break");
export const SESSION_LABEL: Record<SessionType, string> = { focus: "Focus", short_break: "Short break", long_break: "Long break" };

/* ---------------------------------------------------------------- controller */

export type TimerAction = "configure" | "start" | "pause" | "resume" | "stop";
export type TimerConfig = { type?: SessionType; focus?: number; break?: number; long?: number };
export type Completion = { id: string; type: SessionType; seconds: number };
export type TimerView = { timer: TimerState; remaining: number; busy: boolean; completed: Completion | null };
export type TimerNet = {
  command: (id: string, action: TimerAction, revision: number, config?: TimerConfig) => Promise<TimerState>;
  checkin: (id: string) => Promise<TimerState>;
};
type Handle = ReturnType<typeof setTimeout>;
const HEARTBEAT_MS = 120_000;

/**
 * Mirrors one server timer. The server owns the state; this only works out what the clock should read
 * right now, and tells the server "I'm here" when joining, every two minutes, and when time runs out.
 */
export class TimerController {
  private view: TimerView;
  private readonly first: TimerView;
  private clock: ClockSample | null = null;
  private listeners = new Set<() => void>();
  private tickHandle?: Handle; private soonHandle?: Handle; private endHandle?: Handle; private beatHandle?: Handle;
  private live = false; private ending = false;
  private onComplete?: (c: Completion) => void;

  constructor(initial: TimerState, private net: TimerNet) {
    this.first = this.view = { timer: initial, remaining: remainingMs(initial, initial.server_now_ms), busy: false, completed: null };
  }

  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getView = () => this.view;
  /** What the server rendered, so hydration matches. */
  getFirstView = () => this.first;
  serverNow = () => Date.now() + (this.clock?.offset ?? 0);
  private get shared() { return this.view.timer.room_id !== null; }

  start(onComplete?: (c: Completion) => void) {
    this.onComplete = onComplete;
    this.live = true;
    this.clock ??= guessClock(this.view.timer.server_now_ms, Date.now());
    this.tick();
    void this.checkin().then(() => { if (this.live && (this.clock?.rtt ?? 0) > 300) this.checkinSoon(1500); });
    // Also while paused, so everyone present still counts as present when it resumes.
    this.beatHandle = setInterval(() => { if (this.view.timer.status !== "idle") void this.checkin(); }, HEARTBEAT_MS);
  }
  stop() {
    this.live = false; this.ending = false;
    clearTimeout(this.tickHandle); clearTimeout(this.soonHandle); clearTimeout(this.endHandle); clearInterval(this.beatHandle);
  }

  /** Takes a newer state from anywhere: a command, a check-in, or a broadcast. Older ones are ignored. */
  apply(next: TimerState, mine = false) {
    const { timer: prev, completed } = this.view;
    if (next.id !== prev.id || next.revision < prev.revision) return;
    const changed = next.revision > prev.revision;
    const done = next.status === "idle" && next.last_completed_id && next.last_completed_id !== prev.last_completed_id
      ? { id: next.last_completed_id, type: next.last_completed_type ?? "focus", seconds: next.last_completed_s ?? 0 } : null;
    this.set({ timer: next, remaining: remainingMs(next, this.serverNow()), completed: done ?? (changed ? null : completed) });
    if (done) this.onComplete?.(done);
    // Someone else started or resumed. Check in straight away so our time counts from now.
    if (changed && !mine && !this.view.busy && this.shared && next.status === "running") this.checkinSoon(Math.random() * 400);
    this.tick();
  }

  async command(action: TimerAction, config?: TimerConfig) {
    if (this.view.busy) return;
    this.set({ busy: true });
    const sent = Date.now(); const { id, revision } = this.view.timer;
    try {
      const next = await this.net.command(id, action, revision, config);
      this.clock = betterClock(this.clock, sampleClock(sent, Date.now(), next.server_now_ms));
      this.apply(next, true);
    } finally { this.set({ busy: false }); }
  }

  async checkin(): Promise<boolean> {
    const sent = Date.now();
    try {
      const next = await this.net.checkin(this.view.timer.id);
      this.clock = betterClock(this.clock, sampleClock(sent, Date.now(), next.server_now_ms));
      this.apply(next, true);
      return true;
    } catch { return false; }
  }

  dismiss() { this.set({ completed: null }); }

  private checkinSoon(ms: number) { clearTimeout(this.soonHandle); this.soonHandle = setTimeout(() => void this.checkin(), ms); }

  private tick = () => {
    clearTimeout(this.tickHandle);
    const { timer } = this.view; const remaining = remainingMs(timer, this.serverNow());
    if (remaining !== this.view.remaining) this.set({ remaining });
    if (!this.live || timer.status !== "running") return;
    if (remaining <= 0) return this.end();
    this.tickHandle = setTimeout(this.tick, (remaining % 1000 || 1000) + 4);
  };

  /** Asks the server to settle a finished session. It decides whether time is really up, so this retries. */
  private end(attempt = 0) {
    if (this.ending) return;
    this.ending = true;
    // Spread a full room out a little: the first check-in settles the session for everyone.
    const wait = attempt ? Math.min(15_000, 400 * 2 ** attempt) : this.shared ? 60 + Math.random() * 300 : 60;
    this.endHandle = setTimeout(async () => {
      const over = () => this.live && this.view.timer.status === "running" && remainingMs(this.view.timer, this.serverNow()) <= 0;
      if (over()) await this.checkin();
      this.ending = false;
      if (over()) this.end(attempt + 1); else this.tick();
    }, wait);
  }

  private set(patch: Partial<TimerView>) { this.view = { ...this.view, ...patch }; for (const fn of this.listeners) fn(); }
}
