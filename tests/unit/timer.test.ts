import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { betterClock, clockParts, guessClock, phaseOf, remainingMs, sampleClock, TimerController, type TimerNet } from "@/features/focus/timer";
import type { TimerState } from "@/lib/types";

const T0 = Date.UTC(2026, 2, 10, 12);
const timer = (p: Partial<TimerState> = {}): TimerState => ({
  id: "t", room_id: "r", status: "idle", session_type: "focus", duration_s: 1500, started_at_ms: null, accumulated_ms: 0, revision: 0,
  focus_min: 25, break_min: 5, long_break_min: 15, focus_count: 0, last_completed_id: null, last_completed_type: null, last_completed_s: null,
  updated_by: null, server_now_ms: T0, ...p,
});
const running = (p: Partial<TimerState> = {}) => timer({ status: "running", started_at_ms: T0, revision: 1, ...p });

describe("remaining time", () => {
  it("shows 21:00 to someone joining four minutes late", () => {
    expect(clockParts(remainingMs(running(), T0 + 4 * 60_000))).toEqual(["21", "00"]);
  });
  it("counts time before a pause and freezes while paused", () => {
    const paused = timer({ status: "paused", accumulated_ms: 240_000 });
    expect(remainingMs(paused, T0 + 3_600_000)).toBe(21 * 60_000);
    expect(remainingMs(running({ started_at_ms: T0 + 900_000, accumulated_ms: 240_000 }), T0 + 960_000)).toBe(20 * 60_000);
  });
  it("never leaves the range of the session", () => {
    expect(remainingMs(running(), T0 + 9_999_999)).toBe(0);
    expect(remainingMs(running(), T0 - 5000)).toBe(1_500_000);
  });
  it.each([[1_500_000, "25:00"], [1_499_999, "25:00"], [1_499_000, "24:59"], [1, "00:01"], [0, "00:00"], [10_800_000, "180:00"]])("formats %i ms as %s", (ms, text) => {
    expect(clockParts(ms).join(":")).toBe(text);
  });
  it("names the phase", () => {
    expect(phaseOf(running())).toBe("focus"); expect(phaseOf(running({ session_type: "long_break" }))).toBe("break"); expect(phaseOf(timer({ status: "paused" }))).toBe("idle");
  });
});

describe("server clock", () => {
  it("corrects a device clock that is ten minutes fast", () => {
    const device = T0 + 600_000;
    expect(sampleClock(device, device + 80, T0 + 40)).toEqual({ offset: -600_000, rtt: 80 });
  });
  it("prefers the fastest round trip, but notices when the device clock changes", () => {
    const good = { offset: -20, rtt: 40 };
    expect(betterClock(good, { offset: 90, rtt: 400 })).toBe(good);
    expect(betterClock({ offset: 90, rtt: 400 }, good)).toBe(good);
    expect(betterClock(good, { offset: 3_600_000, rtt: 60 }).offset).toBe(3_600_000);
  });
  it("trusts a correct clock over a page that took a moment to arrive", () => {
    expect(guessClock(T0, T0 + 900).offset).toBe(0); expect(guessClock(T0, T0 + 600_000).offset).toBe(-600_000); expect(guessClock(T0, T0 - 60_000).offset).toBe(60_000);
  });
});

describe("controller", () => {
  let server: TimerState; let checkins: number; let made: TimerController[];
  const net: TimerNet = {
    checkin: async () => { checkins++; return { ...server, server_now_ms: Date.now() }; },
    command: async (_id, action, revision) => {
      if (revision === server.revision) server = action === "pause" ? { ...server, status: "paused", started_at_ms: null, accumulated_ms: Date.now() - server.started_at_ms!, revision: revision + 1 } : { ...server, status: "running", started_at_ms: Date.now(), revision: revision + 1 };
      return { ...server, server_now_ms: Date.now() };
    },
  };
  const open = (s: TimerState, onComplete?: (c: unknown) => void) => { server = s; const c = new TimerController(s, net); made.push(c); c.start(onComplete); return c; };
  beforeEach(() => { vi.useFakeTimers({ now: T0 }); checkins = 0; made = []; });
  afterEach(() => { for (const c of made) c.stop(); vi.useRealTimers(); });

  it("ticks once a second without asking the server", async () => {
    const c = open(running()); await vi.advanceTimersByTimeAsync(10_010);
    expect(clockParts(c.getView().remaining).join(":")).toBe("24:50"); expect(checkins).toBe(1);
  });
  it("ignores updates that arrive out of order", () => {
    const c = open(running({ revision: 5 })); c.apply(timer({ revision: 4 }));
    expect(c.getView().timer.status).toBe("running");
    c.apply(timer({ status: "paused", revision: 6 })); expect(c.getView().timer.status).toBe("paused");
  });
  it("checks in at once when someone else starts, and then every two minutes", async () => {
    const c = open(timer()); await vi.advanceTimersByTimeAsync(1000); expect(checkins).toBe(1);
    server = running({ started_at_ms: Date.now() }); c.apply(server); await vi.advanceTimersByTimeAsync(500); expect(checkins).toBe(2);
    await vi.advanceTimersByTimeAsync(240_000); expect(checkins).toBe(4);
  });
  it("lets the server decide when time is up, retries, and reports completion once", async () => {
    const seen: unknown[] = []; const c = open(running({ duration_s: 60 }), (x) => seen.push(x));
    await vi.advanceTimersByTimeAsync(61_000); expect(c.getView()).toMatchObject({ remaining: 0, timer: { status: "running" } }); expect(seen).toEqual([]);
    server = timer({ revision: 2, session_type: "short_break", duration_s: 300, last_completed_id: "s1", last_completed_type: "focus", last_completed_s: 60 });
    await vi.advanceTimersByTimeAsync(5000); c.apply(server);
    expect(seen).toEqual([{ id: "s1", type: "focus", seconds: 60 }]); expect(c.getView().completed?.id).toBe("s1");
    c.apply(running({ revision: 3, last_completed_id: "s1" })); expect(c.getView().completed).toBeNull();
  });
  it("does not celebrate a session that finished before you arrived", async () => {
    const c = open(timer({ last_completed_id: "old", last_completed_type: "focus" })); await vi.advanceTimersByTimeAsync(1000);
    expect(c.getView().completed).toBeNull();
  });
  it("keeps the newer state when someone else acted first", async () => {
    const c = open(running()); await vi.advanceTimersByTimeAsync(60_000);
    server = { ...server, status: "paused", started_at_ms: null, accumulated_ms: 60_000, revision: 2 };
    await c.command("pause"); expect(c.getView()).toMatchObject({ busy: false, timer: { status: "paused", revision: 2 } });
  });
  it("frees the controls after a failed command", async () => {
    server = timer(); const c = new TimerController(server, { ...net, command: async () => { throw new Error("offline"); } }); made.push(c);
    await expect(c.command("start")).rejects.toThrow("offline"); expect(c.getView().busy).toBe(false);
  });
});
