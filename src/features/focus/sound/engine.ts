import type { SoundId } from "@/lib/types";
import { createScene } from "./scenes";

const AHEAD_S = 3; const FILL_MS = 500;
const store = { get: (k: string) => (typeof localStorage === "undefined" ? null : localStorage.getItem(k)), set: (k: string, v: string) => localStorage.setItem(k, v) };

/** Plays one soundscape at a time. Volume belongs to this device and is never shared. */
class SoundEngine {
  private ctx?: AudioContext; private master?: GainNode;
  private now?: { id: SoundId; scene: ReturnType<typeof createScene>; t0: number; pos0: number; until: number; loop: ReturnType<typeof setInterval> };
  private listeners = new Set<() => void>();
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  private emit() { for (const fn of this.listeners) fn(); }

  /** Browsers only allow sound after a tap or key press. */
  isOn = () => this.ctx?.state === "running";
  volume = () => { const v = Number(store.get("shoodo-volume") ?? 0.6); return v >= 0 && v <= 1 ? v : 0.6; };
  muted = () => store.get("shoodo-muted") === "1";
  setVolume(v: number) { store.set("shoodo-volume", String(v)); store.set("shoodo-muted", v === 0 ? "1" : "0"); this.level(); }
  setMuted(m: boolean) { store.set("shoodo-muted", m ? "1" : "0"); if (!m && this.volume() === 0) store.set("shoodo-volume", "0.6"); this.level(); }
  private level() { if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.muted() ? 0 : this.volume() ** 2, this.ctx.currentTime, 0.04); this.emit(); }

  /** Call from a click or key press. */
  async unlock() {
    if (typeof AudioContext === "undefined") return;
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext({ latencyHint: "playback" })); const limit = ctx.createDynamicsCompressor();
      limit.threshold.value = -9; limit.ratio.value = 12; limit.attack.value = 0.004; limit.release.value = 0.2;
      this.master = ctx.createGain(); this.master.gain.value = 0; this.master.connect(limit).connect(ctx.destination);
      ctx.onstatechange = () => this.emit(); this.level();
    }
    if (this.ctx.state !== "running") await this.ctx.resume().catch(() => {});
    this.emit();
  }
  play(id: SoundId, position: number) {
    const { ctx, master } = this; if (!ctx || !master || !this.isOn()) return;
    if (this.now?.id === id && Math.abs(this.now.pos0 + ctx.currentTime - this.now.t0 - position) < 0.3) return;
    this.stop();
    const t0 = ctx.currentTime + 0.06, pos0 = Math.max(0, position) + 0.06; const scene = createScene(ctx, id, t0, pos0);
    scene.out.gain.setValueAtTime(0, ctx.currentTime); scene.out.gain.linearRampToValueAtTime(scene.level, t0 + 0.9); scene.out.connect(master);
    const now = (this.now = { id, scene, t0, pos0, until: pos0, loop: setInterval(() => fill(), FILL_MS) });
    // Starts from the present if a sleeping tab fell behind, instead of playing everything it missed at once.
    const fill = () => { const here = pos0 + ctx.currentTime - t0; const from = Math.max(now.until, here), to = here + AHEAD_S; if (to > from) { scene.schedule(from, to); now.until = to; } };
    fill();
  }
  stop() {
    const { ctx, now } = this; if (!ctx || !now) return;
    this.now = undefined; clearInterval(now.loop); const g = now.scene.out.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t); g.setTargetAtTime(0, t, 0.12); setTimeout(() => now.scene.stop(), 700);
  }
  /** A soft two-note bell when a session ends. */
  chime() {
    const { ctx, master } = this; if (!ctx || !master || !this.isOn()) return;
    [[659.25, 0], [987.77, 0.18]].forEach(([f, d]) => [1, 2.76].forEach((k, i) => {
      const t = ctx.currentTime + d; const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * k;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.28 / (i * 4 + 1), t + 0.008); g.gain.setTargetAtTime(0, t + 0.008, 0.5 / (i + 1)); o.connect(g).connect(master); o.start(t); o.stop(t + 3);
    }));
  }
}
export const engine = new SoundEngine();
