"use client";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Segmented } from "@/components/ui/field";
import { ProgressBar } from "@/components/ui/progress";
import { TimezoneSelect } from "@/components/timezone-select";
import { THRESHOLDS } from "@/lib/types";
import { finishOnboarding, type FormState } from "./actions";
import { useBrowserTimezone } from "./auth-form";
export function OnboardingForm({ name, next }: { name: string; next: string }) {
  const [state, submit, pending] = useActionState<FormState, FormData>(finishOnboarding, {}); const detected = useBrowserTimezone();
  const [threshold, setThreshold] = useState<number>(75); const [tz, setTz] = useState<string>();
  return (
    <form action={submit} className="grid gap-6" noValidate>
      <div><h1 className="text-2xl font-semibold">Set up your days</h1><p className="mt-1 text-muted">You can change all of this later.</p></div>
      <input type="hidden" name="next" value={next} /><input type="hidden" name="threshold" value={threshold} />
      <Field label="Name" error={state.fields?.display_name}>{(a) => <Input {...a} name="display_name" autoComplete="name" defaultValue={state.values?.display_name ?? name} />}</Field>
      <Field label="Username" hint="Friends use this to find you." error={state.fields?.username}>{(a) => <Input {...a} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} defaultValue={state.values?.username} />}</Field>
      <Field label="Timezone" hint="Your days start and end at midnight here.">{(a) => <TimezoneSelect {...a} name="timezone" value={tz ?? detected} onChange={(e) => setTz(e.target.value)} />}</Field>
      <div className="grid gap-3"><p className="text-sm font-medium">Your line</p><p className="text-sm text-muted">Finish at least this much of a day&apos;s tasks and the day counts toward your streak.</p>
        <Segmented label="Streak threshold" value={threshold} onChange={setThreshold} options={THRESHOLDS.map((t) => ({ value: t, label: `${t}%` }))} className="justify-self-start" />
        <ProgressBar pct={threshold} threshold={threshold} label={`Streak line at ${threshold}%`} size="lg" className="my-2" /></div>
      {state.error && <p role="alert" className="rounded-md bg-bad-soft px-3 py-2 text-sm text-bad">{state.error}</p>}
      <Button type="submit" disabled={pending} className="justify-self-start">{pending ? "Saving…" : "Start planning"}</Button>
    </form>
  );
}
