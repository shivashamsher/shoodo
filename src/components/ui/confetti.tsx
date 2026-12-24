import { cn } from "@/lib/utils";
const COLORS = ["bg-flame", "bg-lilac", "bg-ink"];
/** One burst in the logo's colors. Give it a new `key` to fire again. Nothing shows when motion is reduced. */
export function Confetti({ className, style: place, pieces = 26 }: { className?: string; style?: React.CSSProperties; pieces?: number }) {
  return (
    <span aria-hidden style={place} className={cn("pointer-events-none absolute z-30 motion-reduce:hidden", className)}>
      {Array.from({ length: pieces }, (_, i) => {
        const turn = (i * 0.618) % 1; const reach = 70 + ((i * 47) % 110);
        const style = { "--x": `${Math.round((turn - 0.5) * 2 * reach * 1.25)}px`, "--y": `${-Math.round(50 + reach * (1 - Math.abs(turn - 0.5)))}px`, "--r": `${(i * 137) % 720}deg`, animationDelay: `${(i % 5) * 18}ms` } as React.CSSProperties;
        return <span key={i} style={style} className={cn("absolute animate-confetti", COLORS[i % 3], i % 2 ? "size-2.5 rounded-full" : "h-3.5 w-1.5 rounded-full")} />;
      })}
    </span>
  );
}
