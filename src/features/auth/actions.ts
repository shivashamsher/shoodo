"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { action, must } from "@/lib/data";
import { friendlyError } from "@/lib/errors";
import { safeNext } from "@/lib/safe-next";
import { serverClient } from "@/lib/supabase/server";
import { THRESHOLDS } from "@/lib/types";
export type FormState = { error?: string; fields?: Record<string, string>; notice?: string; values?: Record<string, string> };
const email = z.string().trim().pipe(z.email("Enter a valid email address."));
const password = z.string().min(8, "Use at least 8 characters.").max(72, "Use at most 72 characters.");
const fieldErrors = (e: z.ZodError) => Object.fromEntries(e.issues.map((i) => [String(i.path[0]), i.message]));
async function origin() { const h = await headers(); return process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`; }
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const values = { email: str(form, "email") };
  const p = z.object({ email, password: z.string().min(1, "Enter your password.") }).safeParse(Object.fromEntries(form));
  if (!p.success) return { fields: fieldErrors(p.error), values };
  const { error } = await (await serverClient()).auth.signInWithPassword(p.data);
  if (error) return { error: friendlyError(error), values };
  redirect(safeNext(str(form, "next")));
}
export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const values = { email: str(form, "email"), name: str(form, "name") };
  const p = z.object({ name: z.string().trim().min(1, "Enter your name.").max(50), email, password, timezone: z.string().max(64) }).safeParse(Object.fromEntries(form));
  if (!p.success) return { fields: fieldErrors(p.error), values };
  const next = safeNext(str(form, "next"));
  const { data, error } = await (await serverClient()).auth.signUp({ email: p.data.email, password: p.data.password, options: { data: { display_name: p.data.name, timezone: p.data.timezone }, emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}` } });
  if (error) return { error: friendlyError(error), values };
  if (!data.session) return { notice: `We sent a confirmation link to ${p.data.email}. Open it to finish.` };
  redirect(`/onboarding?next=${encodeURIComponent(next)}`);
}
export async function requestReset(_: FormState, form: FormData): Promise<FormState> {
  const p = z.object({ email }).safeParse(Object.fromEntries(form));
  if (!p.success) return { fields: fieldErrors(p.error) };
  const { error } = await (await serverClient()).auth.resetPasswordForEmail(p.data.email, { redirectTo: `${await origin()}/auth/callback?next=/reset-password` });
  if (error) return { error: friendlyError(error) };
  return { notice: "If that email has an account, a reset link is on its way." };
}
export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  const p = z.object({ password }).safeParse(Object.fromEntries(form));
  if (!p.success) return { fields: fieldErrors(p.error) };
  const { error } = await (await serverClient()).auth.updateUser({ password: p.data.password });
  if (error) return { error: friendlyError(error) };
  redirect("/app/today");
}
export async function signOut() { await (await serverClient()).auth.signOut({ scope: "local" }); redirect("/login"); }
export async function finishOnboarding(_: FormState, form: FormData): Promise<FormState> {
  const values = Object.fromEntries([...form].map(([k, v]) => [k, String(v)]));
  const p = z.object({
    username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,20}$/, "Use 3 to 20 letters, numbers or underscores."),
    display_name: z.string().trim().min(1, "Enter your name.").max(50), timezone: z.string().min(1).max(64),
    threshold: z.coerce.number().refine((n) => (THRESHOLDS as readonly number[]).includes(n), "Pick one of the options."),
  }).safeParse(values);
  if (!p.success) return { fields: fieldErrors(p.error), values };
  const r = await action(async (db) => { must(await db.rpc("complete_onboarding", { p_username: p.data.username, p_display_name: p.data.display_name, p_timezone: p.data.timezone, p_threshold: p.data.threshold }).then((x) => ({ data: true, error: x.error }))); });
  if (!r.ok) return r.error.includes("username") ? { fields: { username: r.error }, values } : { error: r.error, values };
  redirect(safeNext(str(form, "next")));
}
