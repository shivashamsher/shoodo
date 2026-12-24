"use client";
import Link from "next/link";
import { useActionState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { requestReset, resetPassword, signIn, signUp, type FormState } from "./actions";
const modes = {
  login: { action: signIn, title: "Welcome back", button: "Sign in", fields: ["email", "password"] },
  signup: { action: signUp, title: "Create your account", button: "Create account", fields: ["name", "email", "new-password"] },
  forgot: { action: requestReset, title: "Reset your password", button: "Send reset link", fields: ["email"] },
  reset: { action: resetPassword, title: "Choose a new password", button: "Save password", fields: ["new-password"] },
} as const;
const noop = () => () => {};
export const useBrowserTimezone = () => useSyncExternalStore(noop, () => Intl.DateTimeFormat().resolvedOptions().timeZone, () => "UTC");
export function AuthForm({ mode, next = "", error }: { mode: keyof typeof modes; next?: string; error?: string }) {
  const m = modes[mode]; const [state, submit, pending] = useActionState<FormState, FormData>(m.action, { error }); const tz = useBrowserTimezone();
  const has = (f: string) => (m.fields as readonly string[]).includes(f); const q = next ? `?next=${encodeURIComponent(next)}` : "";
  if (state.notice) return <div role="status"><h1 className="text-2xl font-semibold">Check your email</h1><p className="mt-2 text-muted">{state.notice}</p></div>;
  return (
    <form action={submit} className="grid gap-4" noValidate>
      <h1 className="mb-2 text-2xl font-semibold">{m.title}</h1>
      <input type="hidden" name="next" value={next} /><input type="hidden" name="timezone" value={tz} />
      {has("name") && <Field label="Name" error={state.fields?.name}>{(a) => <Input {...a} name="name" autoComplete="name" defaultValue={state.values?.name} required />}</Field>}
      {has("email") && <Field label="Email" error={state.fields?.email}>{(a) => <Input {...a} name="email" type="email" autoComplete="email" defaultValue={state.values?.email} required />}</Field>}
      {has("password") && <Field label="Password" error={state.fields?.password}>{(a) => <Input {...a} name="password" type="password" autoComplete="current-password" required />}</Field>}
      {has("new-password") && <Field label="Password" hint="At least 8 characters." error={state.fields?.password}>{(a) => <Input {...a} name="password" type="password" autoComplete="new-password" required />}</Field>}
      {state.error && <p role="alert" className="rounded-md bg-bad-soft px-3 py-2 text-sm text-bad">{state.error}</p>}
      <Button type="submit" disabled={pending} className="mt-1">{pending ? "One moment…" : m.button}</Button>
      <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm text-muted [&_a]:font-medium [&_a]:text-ink [&_a]:underline [&_a]:underline-offset-4">
        {mode === "login" && <><span>New here? <Link href={`/signup${q}`}>Create an account</Link></span><Link href="/forgot-password">Forgot password?</Link></>}
        {mode === "signup" && <span>Already have an account? <Link href={`/login${q}`}>Sign in</Link></span>}
        {mode === "forgot" && <Link href="/login">Back to sign in</Link>}
      </div>
    </form>
  );
}
