import type { SoundId } from "@/lib/types";

/**
 * Every soundscape is synthesized here, so there are no audio files to license or download.
 * Randomness is seeded by position, so everyone in a room at the same position hears the same thing.
 */
export type Scene = { out: GainNode; schedule: (from: number, to: number) => void; stop: () => void };
type Color = "white" | "pink" | "brown";
type Rand = () => number;

function rng(seed: number): Rand {
  let a = seed | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const slotRng = (salt: number, slot: number) => rng(Math.imul(slot + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b));
/** Smooth random movement between 0 and 1. */
function wander(salt: number, x: number) {
  const i = Math.floor(x); const f = x - i; const s = f * f * (3 - 2 * f);
  return slotRng(salt, i)() * (1 - s) + slotRng(salt, i + 1)() * s;
}

const buffers = new WeakMap<BaseAudioContext, Partial<Record<Color, AudioBuffer>>>();
/** Twelve seconds of stereo noise whose end is blended into its start, so the loop has no seam. */
function noiseBuffer(ctx: BaseAudioContext, color: Color) {
  const cache = buffers.get(ctx) ?? {}; buffers.set(ctx, cache);
  if (cache[color]) return cache[color];
  const n = Math.floor(ctx.sampleRate * 12), fade = Math.floor(ctx.sampleRate * 0.5); const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(n + fade); const r = rng(color.length * 977 + ch * 31); let b0 = 0, b1 = 0, b2 = 0, last = 0, sum = 0;
    for (let i = 0; i < raw.length; i++) {
      const w = r() * 2 - 1;
      if (color === "white") raw[i] = w;
      else if (color === "pink") { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; raw[i] = b0 + b1 + b2 + w * 0.1848; }
      else { last = (last + 0.02 * w) / 1.02; raw[i] = last; }
      sum += raw[i] * raw[i];
    }
    const level = 0.2 / Math.sqrt(sum / raw.length); const out = buf.getChannelData(ch);
    for (let i = 0; i < n; i++) { const k = i / fade; out[i] = level * (i < fade ? raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k) : raw[i]); }
  }
  return (cache[color] = buf);
}

function studio(ctx: BaseAudioContext, t0: number, pos0: number) {
  const out = ctx.createGain(); const sources: AudioScheduledSourceNode[] = [];
  const lanes: { param: AudioParam; fn: (p: number) => number; step: number; begun: boolean }[] = [];
  const slots: { size: number; salt: number; make: (r: Rand, pos: number, index: number) => void }[] = [];
  const at = (p: number) => Math.max(ctx.currentTime, t0 + (p - pos0));
  const amp = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filter = (type: BiquadFilterType, freq: number, q = 0.7) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f; };
  const link = (...nodes: AudioNode[]) => { nodes.reduce((a, b) => a.connect(b)); return nodes[nodes.length - 1]; };
  const pan = (v: number) => { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, v)); return p; };
  const noise = (color: Color) => { const s = ctx.createBufferSource(); s.buffer = noiseBuffer(ctx, color); s.loop = true; s.start(t0, pos0 % s.buffer.duration); sources.push(s); return s; };
  /** Moves a parameter along a function of position. */
  const move = (param: AudioParam, fn: (p: number) => number, step = 0.25) => { lanes.push({ param, fn, step, begun: false }); };
  const moving = (fn: (p: number) => number) => { const g = amp(0); move(g.gain, fn); return g; };
  const every = (size: number, salt: number, make: (r: Rand, pos: number, index: number) => void) => { slots.push({ size, salt, make }); };
  const pluck = (g: AudioParam, t: number, peak: number, attack: number, decay: number) => { g.setValueAtTime(0, t); g.linearRampToValueAtTime(peak, t + attack); g.setTargetAtTime(0, t + attack, decay); };
  const tone = (p: number, freq: number, o: { gain: number; decay: number; attack?: number; pan?: number; type?: OscillatorType; to?: number; glide?: number; into?: AudioNode; detune?: number }) => {
    const t = at(p); const osc = ctx.createOscillator(); const g = amp(0); osc.type = o.type ?? "sine"; osc.frequency.setValueAtTime(freq, t); osc.detune.value = o.detune ?? 0;
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide ?? o.decay));
    pluck(g.gain, t, o.gain, o.attack ?? 0.002, o.decay); link(osc, g, pan(o.pan ?? 0), o.into ?? out); osc.start(t); osc.stop(t + (o.attack ?? 0.002) + o.decay * 7);
  };
  const burst = (p: number, o: { freq: number; q?: number; gain: number; decay: number; attack?: number; pan?: number; type?: BiquadFilterType; into?: AudioNode; seed: number }) => {
    const t = at(p); const s = ctx.createBufferSource(); s.buffer = noiseBuffer(ctx, "white"); const g = amp(0); const len = (o.attack ?? 0.001) + o.decay * 7;
    pluck(g.gain, t, o.gain, o.attack ?? 0.001, o.decay); link(s, filter(o.type ?? "bandpass", o.freq, o.q ?? 1), g, pan(o.pan ?? 0), o.into ?? out); s.start(t, o.seed * 10); s.stop(t + len);
  };
  const reverb = (seconds: number, wet: number) => {
    const n = Math.floor(ctx.sampleRate * seconds); const ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const r = rng(ch + 91); const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (r() * 2 - 1) * Math.exp((-6 * i) / n); }
    const c = ctx.createConvolver(); c.buffer = ir; const input = amp(1); link(input, out); link(input, c, amp(wet), out); return input;
  };
  const scene: Scene = {
    out,
    schedule(from, to) {
      for (const l of lanes) {
        if (!l.begun) { l.param.setValueAtTime(l.fn(from), at(from)); l.begun = true; }
        for (let k = Math.floor(from / l.step) + 1; k * l.step <= to; k++) l.param.linearRampToValueAtTime(l.fn(k * l.step), at(k * l.step));
      }
      for (const s of slots) for (let k = Math.ceil(from / s.size); k * s.size < to; k++) s.make(slotRng(s.salt, k), k * s.size, k);
    },
    stop() { for (const s of sources) s.stop(); out.disconnect(); },
  };
  return { ctx, out, at, amp, filter, link, pan, noise, move, moving, every, tone, burst, reverb, sources, scene };
}
type Studio = ReturnType<typeof studio>;

function brown(s: Studio) { s.link(s.noise("brown"), s.filter("lowpass", 900), s.out); }

function rain(s: Studio) {
  s.link(s.noise("pink"), s.filter("highpass", 500), s.filter("lowpass", 8500), s.moving((p) => 0.4 + 0.25 * wander(1, p / 9)), s.out);
  s.link(s.noise("brown"), s.filter("lowpass", 400), s.amp(0.45), s.out);
  s.every(0.5, 2, (r, p) => { for (let i = 0; i < 7; i++) s.tone(p + r() * 0.5, 900 + r() * 2600, { gain: 0.006 + r() ** 3 * 0.05, decay: 0.006 + r() * 0.012, pan: r() * 2 - 1, to: 1200 + r() * 2800 }); });
}

function ocean(s: Studio) {
  s.link(s.noise("brown"), s.filter("lowpass", 260), s.amp(0.45), s.out);
  // Two lanes of waves, each finishing before its next begins, so they roll over one another.
  for (const lane of [0, 1]) {
    const wave = (p: number) => { const x = p + 180 - lane * 9; const k = Math.floor(x / 18); const r = slotRng(20 + lane, k); const u = x - k * 18 - r() * 2.5; const size = 0.55 + r() * 0.45; return u <= 0 ? 0 : size * (u < 5 ? (u / 5) ** 2.2 : Math.exp(-(u - 5) / 2.6)); };
    const f = s.filter("lowpass", 300, 0.4); s.move(f.frequency, (p) => 280 + 2600 * wave(p));
    s.link(s.noise("pink"), f, s.moving((p) => 0.05 + 0.95 * wave(p)), s.pan(lane ? 0.35 : -0.35), s.out);
    s.link(s.noise("white"), s.filter("highpass", 3200), s.moving((p) => 0.14 * wave(p - 0.7) ** 2.5), s.pan(lane ? 0.5 : -0.5), s.out);
  }
}

function forest(s: Studio) {
  s.link(s.noise("pink"), s.filter("bandpass", 420, 0.5), s.moving((p) => 0.25 + 0.6 * wander(30, p / 6)), s.out);
  s.link(s.noise("white"), s.filter("highpass", 2600), s.moving((p) => 0.012 + 0.07 * wander(31, p / 4) ** 2), s.out);
  const air = s.reverb(1.4, 0.5);
  s.every(2.5, 32, (r, p) => {
    if (r() > 0.6) return;
    const kind = r(), start = p + r(), side = r() * 1.6 - 0.8, near = 0.012 + r() ** 2 * 0.045;
    const note = (d: number, f: number, to: number, len: number, g = near) => s.tone(start + d, f, { to, glide: len, decay: len / 2, attack: 0.012, gain: g, pan: side, into: air });
    if (kind < 0.35) { const n = 2 + Math.floor(r() * 4), f = 3000 + r() * 900; for (let i = 0; i < n; i++) note(i * 0.16, f, f * 1.28, 0.08); }
    else if (kind < 0.6) { const n = 7 + Math.floor(r() * 7), f = 4200 + r() * 700; for (let i = 0; i < n; i++) note(i * 0.07, f + (i % 2) * 260, f, 0.04, near * 0.7); }
    else if (kind < 0.85) { const f = 2300 + r() * 500; note(0, f * 1.2, f, 0.32); note(0.45, f * 0.95, f * 1.1, 0.22); }
    else for (let i = 0; i < 3; i++) note(i * 0.55, 500, 460, 0.3, near * 1.3);
  });
}

function fire(s: Studio) {
  s.link(s.noise("brown"), s.filter("lowpass", 190), s.moving((p) => 0.4 + 0.35 * wander(40, p * 0.8)), s.out);
  s.link(s.noise("pink"), s.filter("bandpass", 850, 0.4), s.moving((p) => 0.07 + 0.14 * wander(41, p * 1.4)), s.out);
  s.every(0.5, 42, (r, p) => {
    const n = Math.floor(r() ** 2 * 11);
    for (let i = 0; i < n; i++) s.burst(p + r() * 0.5, { freq: 1300 + r() * 4500, q: 1.5, gain: 0.08 + r() ** 3 * 0.9, decay: 0.002 + r() * 0.007, pan: r() * 1.2 - 0.6, seed: r() });
    if (r() < 0.05) { const q = p + r() * 0.5; s.tone(q, 150, { to: 60, gain: 0.25, decay: 0.03 }); s.burst(q, { freq: 2200, gain: 0.8, decay: 0.012, seed: r() }); }
  });
}

function cafe(s: Studio) {
  const room = s.reverb(1.1, 0.6);
  s.link(s.noise("brown"), s.filter("lowpass", 420), s.amp(0.16), s.out);
  // Overlapping voices with no words: a buzzing source shaped by drifting vowel resonances.
  for (let v = 0; v < 8; v++) {
    const base = v % 2 ? 175 + v * 6 : 95 + v * 5; const osc = s.ctx.createOscillator(); osc.type = "sawtooth"; osc.frequency.value = base; osc.start(s.at(0)); s.sources.push(osc);
    const f1 = s.filter("bandpass", 500, 5), f2 = s.filter("bandpass", 1300, 7), g = s.amp(0), side = s.pan((v / 7) * 1.6 - 0.8);
    osc.connect(f1); osc.connect(f2); f1.connect(g); f2.connect(g); s.link(g, s.filter("lowpass", 1700), side, room);
    s.every(0.21, 50 + v, (r, p) => {
      const t = s.at(p + r() * 0.07); const talking = wander(60 + v, p / 3.1) > 0.48 && r() > 0.15;
      g.gain.setTargetAtTime(talking ? 0.05 + r() * 0.09 : 0, t, 0.035);
      if (talking) { f1.frequency.setTargetAtTime(320 + r() * 480, t, 0.03); f2.frequency.setTargetAtTime(900 + r() * 1100, t, 0.03); osc.frequency.setTargetAtTime(base * (0.9 + r() * 0.3), t, 0.06); }
    });
  }
  s.every(3, 70, (r, p) => {
    if (r() > 0.55) return;
    const f = 1500 + r() * 1300, side = r() * 1.6 - 0.8, hits = 1 + Math.floor(r() * 3);
    for (let h = 0; h < hits; h++) { const q = p + r() * 2 + h * (0.09 + r() * 0.1); [1, 2.32, 4.25].forEach((k, i) => s.tone(q, f * k, { gain: (0.022 * (0.4 + r())) / (i + 1), decay: 0.09 / (i + 1), pan: side, into: room })); }
  });
  s.every(45, 71, (r, p) => { if (r() < 0.6) s.burst(p + r() * 20, { freq: 4800, q: 0.6, gain: 0.05, attack: 0.6, decay: 0.7, pan: 0.6, into: room, seed: r() }); });
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** [bass, ...chord], one per bar. */
const PROGRESSIONS = [
  [[41, 57, 60, 64, 67], [40, 55, 59, 62, 67], [38, 57, 60, 64, 65], [36, 55, 59, 62, 64]],
  [[45, 55, 59, 60, 64], [41, 57, 60, 64, 67], [36, 55, 59, 62, 64], [43, 57, 59, 62, 64]],
  [[38, 57, 60, 64, 65], [43, 57, 59, 64, 65], [36, 55, 59, 62, 64], [45, 55, 60, 64, 67]],
];
function lofi(s: Studio) {
  const beat = 60 / 74; const tape = s.filter("lowpass", 2600, 0.5); const hall = s.reverb(1.6, 0.22); s.link(tape, hall); const drums = s.filter("lowpass", 5200, 0.5); drums.connect(s.out);
  s.link(s.noise("pink"), s.filter("highpass", 1200), s.amp(0.045), s.out);
  s.every(0.5, 80, (r, p) => { if (r() < 0.6) s.burst(p + r() * 0.5, { freq: 2500 + r() * 3000, gain: 0.02 + r() ** 4 * 0.1, decay: 0.002, pan: r() - 0.5, seed: r() }); });
  s.every(beat, 81, (r, p, k) => {
    const inBar = k % 4, bar = Math.floor(k / 4), section = Math.floor(bar / 8); const prog = PROGRESSIONS[Math.floor(slotRng(82, section)() * PROGRESSIONS.length)];
    const [bass, ...chord] = prog[bar % 4]; const swing = beat * 0.62, wow = (wander(83, p / 2.7) - 0.5) * 16; const quiet = bar % 16 === 15;
    const keys = (q: number, level: number, hold: number) => chord.forEach((m, i) => {
      const o = { pan: (i - 1.5) * 0.18, into: tape, detune: wow, attack: 0.012 }; const t = q + i * 0.011;
      s.tone(t, hz(m), { ...o, gain: 0.085 * level, decay: hold }); s.tone(t, hz(m) * 2, { ...o, gain: 0.022 * level, decay: hold * 0.5 }); s.tone(t, hz(m) * 4, { ...o, gain: 0.012 * level, decay: 0.05 });
    });
    if (inBar === 0) { keys(p, 1, 0.95); s.tone(p, hz(bass), { gain: 0.24, decay: 0.55, attack: 0.015, type: "triangle", into: tape, detune: wow }); }
    if (inBar === 2 && r() < 0.55) keys(p + swing, 0.55, 0.5);
    if (inBar === 2 && r() < 0.7) s.tone(p + swing, hz(bass + (r() < 0.5 ? 7 : 12)), { gain: 0.15, decay: 0.3, attack: 0.012, type: "triangle", into: tape, detune: wow });
    if (!quiet) {
      if (inBar === 0 || (inBar === 2 && r() < 0.8)) s.tone(p, 118, { to: 46, glide: 0.09, gain: 0.42, decay: 0.075, into: drums });
      if (inBar % 2 === 1) { s.burst(p + 0.012, { freq: 1700, q: 0.6, gain: 0.26, decay: 0.045, into: drums, seed: r() }); s.tone(p + 0.012, 190, { to: 150, gain: 0.07, decay: 0.04, into: drums }); }
      for (const [d, g] of [[0, 0.05], [swing, 0.032]]) if (r() < 0.9) s.burst(p + d, { type: "highpass", freq: 7000, gain: g * (0.7 + r() * 0.6), decay: 0.014, pan: 0.2, into: drums, seed: r() });
    }
    // A sparse line drawn from the chord's own scale, resting every other phrase.
    if (Math.floor(bar / 2) % 2 === 1 && r() < 0.5) { const scale = [72, 74, 76, 79, 81, 84]; s.tone(p + (r() < 0.5 ? swing : 0), hz(scale[Math.floor(r() * scale.length)]), { gain: 0.05, decay: 0.4, attack: 0.02, pan: -0.25, into: tape, detune: wow }); }
  });
}

/** Balanced by measurement so switching sounds does not change the loudness much. */
const LEVEL: Record<SoundId, number> = { lofi: 1.8, rain: 1, cafe: 2.4, brown: 0.6, fire: 1.05, forest: 1.8, ocean: 1 };
const MAKE: Record<SoundId, (s: Studio) => void> = { lofi, rain, cafe, brown, fire, forest, ocean };
export function createScene(ctx: BaseAudioContext, id: SoundId, t0: number, position: number): Scene & { level: number } {
  const s = studio(ctx, t0, position); MAKE[id](s);
  return { ...s.scene, level: LEVEL[id] };
}
