"use client";
import { ChevronDown } from "lucide-react";
import { Switch as RSwitch } from "radix-ui";
import { useId } from "react";
import { cn } from "@/lib/utils";
const control = "w-full rounded-md border border-line-strong/60 bg-surface px-3 text-ink placeholder:text-faint transition-colors duration-150 hover:border-line-strong focus-visible:border-ink focus-visible:outline-1 focus-visible:outline-offset-0 disabled:opacity-60 max-md:text-base";
export function Input({ className, ...p }: React.ComponentProps<"input">) { return <input className={cn(control, "h-10 max-md:h-11", className)} {...p} />; }
export function Textarea({ className, ...p }: React.ComponentProps<"textarea">) { return <textarea className={cn(control, "min-h-20 resize-y py-2", className)} {...p} />; }
export function Select({ className, children, ...p }: React.ComponentProps<"select">) {
  return <span className={cn("relative block", className)}><select className={cn(control, "h-10 appearance-none pr-9 max-md:h-11")} {...p}>{children}</select><ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" /></span>;
}
/** Label, control, hint and error, wired together for assistive tech. */
export function Field({ label, hint, error, children, className }: { label: string; hint?: React.ReactNode; error?: string; className?: string; children: (a: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => React.ReactNode }) {
  const id = useId(); const note = error ?? hint;
  return (
    <div className={cn("grid gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      {children({ id, "aria-describedby": note ? `${id}-note` : undefined, "aria-invalid": error ? true : undefined })}
      {note && <p id={`${id}-note`} className={cn("text-sm", error ? "text-bad" : "text-muted")}>{note}</p>}
    </div>
  );
}
export function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-6 py-3">
      <div><label htmlFor={id} className="font-medium">{label}</label>{hint && <p id={`${id}-h`} className="text-sm text-muted">{hint}</p>}</div>
      <RSwitch.Root id={id} aria-describedby={hint ? `${id}-h` : undefined} checked={checked} onCheckedChange={onChange} disabled={disabled} className="relative h-6 w-10 shrink-0 rounded-full bg-line-strong transition-colors duration-150 after:absolute after:-inset-2.5 data-[state=checked]:bg-ink">
        <RSwitch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-paper transition-transform duration-150 data-[state=checked]:translate-x-[18px]" />
      </RSwitch.Root>
    </div>
  );
}
/** A small set of mutually exclusive choices. */
export function Segmented<T extends string | number>({ label, options, value, onChange, className }: { label: string; options: readonly { value: T; label: string }[]; value: T; onChange: (v: T) => void; className?: string }) {
  const name = useId();
  return (
    <fieldset className={cn("inline-flex max-w-full flex-wrap rounded-md bg-sunken p-0.5", className)}>
      <legend className="sr-only">{label}</legend>
      {options.map((o) => (
        <label key={o.value} className="relative grid min-h-8 cursor-pointer place-items-center rounded-sm px-3 text-sm text-muted transition-colors duration-150 hover:text-ink has-checked:bg-surface has-checked:font-medium has-checked:text-ink has-checked:shadow-[0_0_0_1px_var(--line)] has-focus-visible:outline-2 has-focus-visible:outline-ink max-md:min-h-10">
          <input type="radio" name={name} className="absolute inset-0 cursor-pointer opacity-0" checked={o.value === value} onChange={() => onChange(o.value)} />{o.label}
        </label>
      ))}
    </fieldset>
  );
}
