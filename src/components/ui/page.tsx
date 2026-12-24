import { cn } from "@/lib/utils";
export function PageHeader({ title, description, children }: { title: string; description?: React.ReactNode; children?: React.ReactNode }) {
  return <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3"><div><h1 className="text-2xl font-semibold">{title}</h1>{description && <p className="mt-0.5 text-muted">{description}</p>}</div>{children && <div className="flex flex-wrap items-center gap-2">{children}</div>}</header>;
}
export function Section({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return <section className={cn("mt-10 first:mt-0", className)}><div className="mb-3 flex items-center justify-between gap-4"><h2 className="text-base font-semibold">{title}</h2>{action}</div>{children}</section>;
}
/** Label and number pairs in a plain row, separated by rules rather than boxed in cards. */
export function Stats({ items, className }: { items: { label: string; value: React.ReactNode }[]; className?: string }) {
  return <dl className={cn("grid grid-cols-2 gap-x-6 gap-y-5 sm:flex sm:flex-wrap sm:gap-0", className)}>{items.map((s) => <div key={s.label} className="sm:border-l sm:px-6 sm:first:border-0 sm:first:pl-0"><dt className="text-sm text-muted">{s.label}</dt><dd className="num text-2xl font-semibold">{s.value}</dd></div>)}</dl>;
}
