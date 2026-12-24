/**
 * SHOODO medals. Every mark on a medal stands for one thing you did: an arc, tick or dot is
 * a day, a square is a task, a ring is a whole. Locked medals fill in as you go.
 */
const C = 48;
const at = (r: number, turn: number) => { const a = (turn - 0.25) * 2 * Math.PI; return `${(C + r * Math.cos(a)).toFixed(2)} ${(C + r * Math.sin(a)).toFixed(2)}`; };
const make = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i));
const arc = (i: number, n: number, r: number, gap = 0.18) => `M${at(r, (i + gap / 2) / n)}A${r} ${r} 0 0 1 ${at(r, (i + 1 - gap / 2) / n)}`;
const ticks = (n: number, from: number, to: number) => make(n, (i) => `M${at(from, i / n)}L${at(to, i / n)}`);
const ring = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0`;
/** 365 dots in a sunflower spiral, leaving room for the number. */
const year = () => make(365, (i) => `M${at(Math.sqrt(20 ** 2 + (44 ** 2 - 20 ** 2) * ((i + 0.5) / 365)), i * 0.38196601)}h.01`);
const week = () => make(7, (i) => { if (!i) return ring(C, C, 10); const [x, y] = at(30, (i - 1) / 6).split(" ").map(Number); return ring(x, y, 10); });

type Design = { marks: string[]; width: number; cap?: "round" | "square"; text?: string; size?: number; ink?: boolean; slipped?: string };
const DESIGNS: Record<string, Design> = {
  perfect_day: { marks: [ring(C, C, 38)], width: 8, text: "100%", size: 19 },
  streak_7: { marks: make(7, (i) => arc(i, 7, 38)), width: 8, text: "7", size: 32 },
  perfect_week: { marks: week(), width: 5.5 },
  streak_30: { marks: ticks(30, 32, 43), width: 4, text: "30", size: 26 },
  streak_100: { marks: ticks(100, 32, 44), width: 1.5, text: "100", size: 21 },
  streak_365: { marks: year(), width: 2.4, cap: "round", text: "365", size: 15 },
  tasks_100: { marks: make(100, (i) => `M${12 + 8 * (i % 10)} ${12 + 8 * Math.floor(i / 10)}h.01`), width: 5, cap: "square", ink: true },
  first_challenge: { marks: [ring(35, C, 25), ring(61, C, 25)], width: 7, ink: true },
  comeback: { marks: [0, 1, 2, 4, 5, 6].map((i) => arc(i, 7, 38)), width: 8, slipped: arc(3, 7, 26) },
};
export function Medal({ id, earned, done = 0 }: { id: string; earned: boolean; done?: number }) {
  const m = DESIGNS[id]; if (!m) return null; const n = earned ? m.marks.length : Math.min(done, m.marks.length); const stroke = { fill: "none", strokeWidth: m.width, strokeLinecap: m.cap ?? ("butt" as const) };
  return (
    <svg viewBox="0 0 96 96" aria-hidden className="-ml-2 size-28 forced-color-adjust-none sm:size-32">
      {n < m.marks.length && <path d={m.marks.slice(n).join("")} {...stroke} className="stroke-line-strong/40" />}
      {n > 0 && <path d={m.marks.slice(0, n).join("")} {...stroke} className={m.ink ? "stroke-lilac" : "stroke-flame"} />}
      {m.slipped && <path d={m.slipped} {...stroke} className="stroke-line-strong/40" />}
      {m.text && <text x={C} y={C} textAnchor="middle" dominantBaseline="central" fontSize={m.size} fontWeight={700} letterSpacing="-0.02em" className={earned ? "fill-ink" : "fill-muted"}>{m.text}</text>}
    </svg>
  );
}
