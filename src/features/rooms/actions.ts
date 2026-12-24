"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { action } from "@/lib/data";
import { ROOM_SIZES, ROOM_TYPES, type Result } from "@/lib/types";
const input = z.object({
  name: z.string().trim().min(1, "Give the room a name.").max(60, "Use a shorter name, up to 60 characters."), description: z.string().trim().max(300), goal: z.string().trim().max(140),
  type: z.enum(ROOM_TYPES), visibility: z.enum(["private", "invite", "link"]), max: z.number().refine((n) => (ROOM_SIZES as readonly number[]).includes(n)),
});
export type RoomInput = z.input<typeof input>;
export async function createRoom(raw: RoomInput): Promise<Result<string>> {
  const p = input.safeParse(raw); if (!p.success) return { ok: false, error: p.error.issues[0].message };
  return action(async (db) => { const { data, error } = await db.rpc("create_room", { p_name: p.data.name, p_description: p.data.description, p_type: p.data.type, p_visibility: p.data.visibility, p_max: p.data.max, p_goal: p.data.goal }); if (error) throw error; return data as string; });
}
export async function respondToRoomInvite(roomId: string, accept: boolean): Promise<Result> {
  const r = await action(async (db) => { const { error } = await db.rpc("respond_room_invite", { p_room: roomId, p_accept: accept }); if (error) throw error; });
  revalidatePath("/app/study-rooms"); return r;
}
export async function joinByCode(code: string): Promise<Result<string>> {
  return action(async (db) => { const { data, error } = await db.rpc("join_by_code", { p_code: code }); if (error) throw error; return data as string; });
}
