export function Group({ id, title, hint, children }: { id: string; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6 border-t py-8 md:grid md:grid-cols-[15rem_minmax(0,1fr)] md:gap-12">
      <div className="mb-5"><h2 id={`${id}-title`} className="font-semibold">{title}</h2>{hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}</div>
      <div className="max-w-md min-w-0">{children}</div>
    </section>
  );
}
