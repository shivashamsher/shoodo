import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { friendlyError } from "./errors";
import { serverClient } from "./supabase/server";
import type { Profile, Result, Settings } from "./types";

/** Verified user id, or null. Validates the token rather than trusting the cookie. */
export const currentUserId = cache(async () => {
  const { data } = await (await serverClient()).auth.getClaims();
  return data?.claims.sub ?? null;
});
export async function requireUserId() { return (await currentUserId()) ?? redirect("/login"); }

/** The signed-in person with settings. Redirects to sign-in or onboarding when needed. */
export const requireMe = cache(async () => {
  const id = await requireUserId(); const db = await serverClient();
  const [p, s] = await Promise.all([
    db.from("profiles").select("id,username,display_name,avatar_url,bio,onboarded_at").eq("id", id).single(),
    db.from("user_settings").select("timezone,streak_threshold,share_progress,task_visibility,share_focus,notify_streak,notify_friends,notify_challenges,notify_rooms,default_focus_min,default_break_min,default_room_type,default_room_max,focus_task_id").eq("user_id", id).single(),
  ]);
  if (p.error) throw p.error; if (s.error) throw s.error;
  const profile = p.data as Profile;
  if (!profile.onboarded_at) redirect("/onboarding");
  return { profile, settings: s.data as Settings };
});

/** Calls a database function for a page. Throws, so the nearest error boundary shows. */
export async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await (await serverClient()).rpc(fn, args);
  if (error) throw error;
  return data as T;
}
/** For Server Actions: checks sign-in, runs the work, and returns a friendly error instead of throwing. */
export async function action<T>(work: (db: Awaited<ReturnType<typeof serverClient>>, userId: string) => Promise<T>): Promise<Result<T>> {
  const id = await currentUserId();
  if (!id) return { ok: false, error: friendlyError({ message: "not_authenticated" }) };
  try { return { ok: true, data: await work(await serverClient(), id) }; }
  catch (e) { return { ok: false, error: friendlyError(e) }; }
}
/** Unwraps a Supabase response, throwing its error. */
export function must<T>(r: { data: T; error: unknown }): NonNullable<T> { if (r.error) throw r.error; return r.data as NonNullable<T>; }
