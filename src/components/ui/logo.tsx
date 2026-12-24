import { cn } from "@/lib/utils";
import { LETTERS, LILAC, LOGO_BOX, MARK_BOX, ORANGE, POLE, RAYS } from "./logo-art";

/** `wave` flutters all the time, `intro` plants the flag first, `hover` flutters when pointed at. */
type Motion = "wave" | "intro" | "hover";
type FlagState = { orange?: boolean; rays?: boolean };

function Flag({ orange = true, rays = true }: FlagState) {
  return (
    <g className="logo-flag">
      <g className="logo-unfurl" data-out><path className="logo-wave" data-late d={LILAC} fill="var(--lilac)" /></g>
      <g className="logo-unfurl" data-first data-out={orange || undefined}><path className="logo-wave" d={ORANGE} fill="var(--flame)" /></g>
      <path d={POLE} stroke="currentColor" strokeWidth={47.5} strokeLinecap="round" />
      {RAYS.map((d, i) => <path key={d} className="logo-ray" data-out={rays || undefined} style={{ "--i": i } as React.CSSProperties} d={d} stroke="currentColor" strokeWidth={21.5} strokeLinecap="round" />)}
    </g>
  );
}

/** The full logo. Decorative: the link or heading around it carries the name. */
export function Logo({ className, motion = "hover" }: { className?: string; motion?: Motion }) {
  return (
    <svg viewBox={LOGO_BOX} fill="none" aria-hidden data-motion={motion} className={cn("logo block h-9 w-auto overflow-visible forced-color-adjust-none", className)}>
      <Flag />
      {LETTERS.map((parts, i) => <g key={i} className="logo-letter" style={{ "--i": i } as React.CSSProperties} fill="currentColor" fillRule="evenodd">{parts.map((d) => <path key={d} d={d} />)}</g>)}
    </svg>
  );
}
/** Just the flag. `orange` and `rays` can be held back until there is something to celebrate. */
export function Mark({ className, motion = "wave", ...state }: { className?: string; motion?: Motion } & FlagState) {
  return <svg viewBox={MARK_BOX} fill="none" aria-hidden data-motion={motion} className={cn("logo block overflow-visible forced-color-adjust-none", className)}><Flag {...state} /></svg>;
}
