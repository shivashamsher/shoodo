"use client";
import { Plus } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Segmented } from "@/components/ui/field";
import { createChallenge } from "./actions";
import { amount, challengeSchema, goalText, KINDS, PRESETS, type Kind } from "./schema";

const blank = (p = PRESETS[0]) => ({ name: p.name, kind: p.kind, target: String(p.target), days: String(p.days) });
export function CreateChallenge() {
  const [open, setOpen] = useState(false); const [form, setForm] = useState(blank); const [errors, setErrors] = useState<Record<string, string>>({}); const [error, setError] = useState<string>(); const [pending, start] = useTransition();
  const set = (v: Partial<typeof form>) => { setForm({ ...form, ...v }); setErrors({}); setError(undefined); };
  const number = (v: string) => (v.trim() === "" ? NaN : Number(v)); const value = { name: form.name, kind: form.kind, target: number(form.target), days: number(form.days) };
  const parsed = challengeSchema.safeParse(value);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsed.success) { setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]))); return; }
    start(async () => {
      const r = await createChallenge(parsed.data); if (!r.ok) { setError(r.error); return; }
      setOpen(false); toast.success("Challenge started"); setForm(blank());
    });
  };
  return (
    <>
      <Button onClick={() => setOpen(true)}><Plus aria-hidden />New challenge</Button>
      <Dialog open={open} onOpenChange={setOpen} title="New challenge" description="It starts today. Your friends will be told, and can join.">
        <form onSubmit={submit} noValidate className="grid gap-5">
          <div role="group" aria-label="Start from" className="flex flex-wrap gap-2">{PRESETS.map((p) => <Button key={p.name} size="sm" variant={p.name === form.name && p.kind === form.kind && String(p.target) === form.target && String(p.days) === form.days ? "primary" : "secondary"} onClick={() => set(blank(p))}>{p.name}</Button>)}</div>
          <Field label="Name" error={errors.name}>{(a) => <Input {...a} value={form.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} />}</Field>
          <div className="grid gap-1.5"><p className="text-sm font-medium">What counts</p><Segmented<Kind> label="What counts" options={KINDS} value={form.kind} onChange={(kind) => set({ kind })} className="justify-self-start" /></div>
          <div className="grid grid-cols-2 gap-4">
            <Field label={form.kind === "secured_days" ? "Days to secure" : form.kind === "tasks" ? "Tasks each" : "Minutes each"} error={errors.target} hint={form.kind === "focus_minutes" && value.target > 0 ? `That's ${amount("focus_minutes", value.target)}.` : undefined}>{(a) => <Input {...a} type="number" inputMode="numeric" min={1} value={form.target} onChange={(e) => set({ target: e.target.value })} />}</Field>
            <Field label="Length in days" error={errors.days}>{(a) => <Input {...a} type="number" inputMode="numeric" min={1} max={366} value={form.days} onChange={(e) => set({ days: e.target.value })} />}</Field>
          </div>
          {parsed.success && <p className="text-muted">Everyone&apos;s goal: <span className="font-medium text-ink">{goalText(parsed.data.kind, parsed.data.target, parsed.data.days)}</span></p>}
          {error && <p role="alert" className="rounded-md bg-bad-soft px-3 py-2 text-sm text-bad">{error}</p>}
          <Button type="submit" disabled={pending} className="justify-self-start">{pending ? "Starting…" : "Start challenge"}</Button>
        </form>
      </Dialog>
    </>
  );
}
