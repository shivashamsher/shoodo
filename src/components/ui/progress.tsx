import { cn } from "@/lib/utils";
import { Mark } from "./logo";
/** SHOODO's signature: progress always shows the line you need to reach. Lilac is on the way, orange is over the line. `flag` plants the logo's flag on it. */
export function ProgressBar({ pct, threshold, label, className, flag, size = "md" }: { pct: number; threshold?: number; label: string; flag?: boolean; className?: string; size?: "sm" | "md" | "lg" }) {
  const reached = threshold === undefined ? pct >= 100 : pct >= threshold; const h = { sm: "h-1", md: "h-2", lg: "h-3" }[size];
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.min(100, pct)} aria-valuemin={0} aria-valuemax={100} className={cn("relative w-full", className)}>
      <div className={cn("overflow-hidden rounded-full bg-heat-0", h)}><div className={cn("h-full rounded-full transition-[width,background-color] duration-500 ease-out", reached ? "bg-flame" : "bg-lilac")} style={{ width: `${Math.min(100, pct)}%` }} /></div>
      {flag && threshold !== undefined && <span aria-hidden className="pointer-events-none absolute bottom-full mb-px w-11" style={{ left: `min(calc(${threshold}% - 9px), calc(100% - 2.75rem))` }}><Mark orange={reached} rays={reached} className="w-full" /></span>}
      {threshold !== undefined && threshold < 100 && <span aria-hidden className={cn("absolute -inset-y-1 w-0.5 rounded-full", reached ? "bg-ink" : "bg-line-strong")} style={{ left: `${threshold}%` }} />}
    </div>
  );
}
export function ProgressRing({ pct, threshold, size = 56, stroke = 5, children, label }: { pct: number; threshold?: number; size?: number; stroke?: number; children?: React.ReactNode; label: string }) {
  const r = (size - stroke) / 2 - 2; const c = 2 * Math.PI * r; const reached = threshold !== undefined && pct >= threshold; const a = ((threshold ?? 0) / 100) * 2 * Math.PI - Math.PI / 2; const m = size / 2;
  return (
    <span role="img" aria-label={`${label}: ${pct}%`} className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0" aria-hidden>
        <circle cx={m} cy={m} r={r} fill="none" strokeWidth={stroke} className="stroke-heat-0" />
        <circle cx={m} cy={m} r={r} fill="none" strokeWidth={stroke} strokeLinecap={pct > 0 ? "round" : "butt"} strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, pct) / 100)} transform={`rotate(-90 ${m} ${m})`} className={cn("transition-[stroke-dashoffset] duration-500 ease-out", reached ? "stroke-flame" : "stroke-lilac")} />
        {threshold !== undefined && threshold < 100 && <line x1={m + (r - stroke / 2 - 1) * Math.cos(a)} y1={m + (r - stroke / 2 - 1) * Math.sin(a)} x2={m + (r + stroke / 2 + 1) * Math.cos(a)} y2={m + (r + stroke / 2 + 1) * Math.sin(a)} strokeWidth={2} className={reached ? "stroke-surface" : "stroke-line-strong"} />}
      </svg>
      <span className="num relative">{children}</span>
    </span>
  );
}
