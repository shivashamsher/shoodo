import Link from "next/link";
import { cn } from "@/lib/utils";
const base = "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-bold whitespace-nowrap transition-[color,background-color,transform] duration-150 active:scale-[.97] disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0";
const variants = {
  primary: "bg-flame text-on-flame hover:bg-[color-mix(in_srgb,var(--flame)_86%,white)]",
  secondary: "border border-line bg-surface text-ink hover:bg-hover",
  ghost: "text-muted hover:bg-hover hover:text-ink",
  danger: "bg-bad-soft text-bad hover:bg-bad hover:text-paper",
};
const sizes = { md: "h-10 px-4 text-[15px]", sm: "h-9 px-3.5 text-sm max-md:h-10", lg: "h-12 px-6 text-base" };
type Look = { variant?: keyof typeof variants; size?: keyof typeof sizes };
export const buttonClass = ({ variant = "primary", size = "md" }: Look = {}) => cn(base, variants[variant], sizes[size]);
export function Button({ variant, size, className, type = "button", ...p }: React.ComponentProps<"button"> & Look) {
  return <button type={type} className={cn(buttonClass({ variant, size }), className)} {...p} />;
}
export function ButtonLink({ variant, size, className, ...p }: React.ComponentProps<typeof Link> & Look) {
  return <Link className={cn(buttonClass({ variant, size }), className)} {...p} />;
}
/** Icon-only button. `label` is required: it is the accessible name and the hover title. */
export function IconButton({ label, className, type = "button", ...p }: React.ComponentProps<"button"> & { label: string }) {
  return <button type={type} aria-label={label} title={label} className={cn("inline-grid size-9 shrink-0 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-hover hover:text-ink disabled:opacity-50 max-md:size-11 [&_svg]:size-[18px]", className)} {...p} />;
}
