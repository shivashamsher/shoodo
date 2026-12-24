import { cn } from "@/lib/utils";
/**
 * The line, and the ground beyond it, which fills in once the sample day is secured.
 * Placed under the demo and again under the section below it, so the two read as one.
 */
export function Beyond({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("pointer-events-none absolute inset-y-0 right-0 left-3/4", className)}>
      <span className="absolute inset-0 origin-left scale-x-0 bg-ember-soft transition-transform duration-300 ease-out group-has-[[data-secured=true]]/day:scale-x-100" />
      <span className="absolute inset-y-0 left-0 w-0.5 bg-line-strong transition-colors duration-300 group-has-[[data-secured=true]]/day:bg-flame" />
    </span>
  );
}
