"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { action } from "@/lib/data";
import { ROOM_SIZES, ROOM_TYPES, THRESHOLDS, type Result } from "@/lib/types";

const minutes = (max: number) => z.number().int().min(1).max(max);
const settings = z.strictObject({
  timezone: z.string().min(1).max(64), streak_threshold: z.literal(THRESHOLDS),
  share_progress: z.boolean(), task_visibility: z.enum(["titles", "counts"]), share_focus: z.boolean(),
  notify_streak: z.boolean(), notify_friends: z.boolean(), notify_challenges: z.boolean(), notify_rooms: z.boolean(),
  default_focus_min: minutes(180), default_break_min: minutes(60), default_room_type: z.enum(ROOM_TYPES), default_room_max: z.literal(ROOM_SIZES),
}).partial();
export type SettingsPatch = z.infer<typeof settings>;
const invalid = () => Object.assign(new Error("invalid_input"), { code: "22023" });

export async function updateSettings(patch: SettingsPatch): Promise<Result> {
  const r = await action(async (db, me) => {
    const p = settings.safeParse(patch);
    if (!p.success || !Object.keys(p.data).length) throw invalid();
    const { error } = await db.from("user_settings").update(p.data).eq("user_id", me);
    if (error) throw error;
  });
  if (r.ok) revalidatePath("/app", "layout");
  return r;
}

export type ProfileState = { savedAt?: number; error?: string; fields?: Record<string, string>; values?: Record<string, string> };
const profile = z.object({
  display_name: z.string().trim().min(1, "Enter your name.").max(50, "Use at most 50 characters."),
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,20}$/, "Use 3 to 20 letters, numbers or underscores."),
  bio: z.string().trim().max(200, "Use at most 200 characters."),
});
export async function updateProfile(_: ProfileState, form: FormData): Promise<ProfileState> {
  const values = Object.fromEntries([...form].map(([k, v]) => [k, String(v)]));
  const p = profile.safeParse(values);
  if (!p.success) return { fields: Object.fromEntries(p.error.issues.map((i) => [String(i.path[0]), i.message])), values };
  const r = await action(async (db, me) => { const { error } = await db.from("profiles").update(p.data).eq("id", me); if (error) throw error; });
  if (!r.ok) return r.error.includes("username") ? { fields: { username: r.error }, values } : { error: r.error, values };
  revalidatePath("/app", "layout");
  return { savedAt: Date.now(), values: p.data };
}

/** The picture goes straight from the browser to storage. Only its path is stored, and it is built here. */
export async function saveAvatar(hasPhoto: boolean): Promise<Result> {
  const r = await action(async (db, me) => {
    const { error } = await db.from("profiles").update({ avatar_url: hasPhoto ? `${me}/avatar.webp?v=${Date.now()}` : null }).eq("id", me);
    if (error) throw error;
  });
  if (r.ok) revalidatePath("/app", "layout");
  return r;
}
