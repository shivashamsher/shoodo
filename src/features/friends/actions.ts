"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { action } from "@/lib/data";
import type { Result } from "@/lib/types";

// The database functions check every permission themselves. These only pass ids along.
async function call<T = void>(fn: string, ids: Record<string, string>, extra: Record<string, unknown> = {}): Promise<Result<T>> {
  const result = await action(async (db) => {
    for (const v of Object.values(ids)) z.uuid().parse(v);
    const { data, error } = await db.rpc(fn, { ...ids, ...extra });
    if (error) throw error;
    return data as T;
  });
  if (result.ok) revalidatePath("/app/friends", "layout");
  return result;
}

export async function sendRequest(userId: string) { return call<"sent" | "friend">("send_friend_request", { p_user: userId }); }
export async function respondRequest(friendshipId: string, accept: boolean) { return call("respond_friend_request", { p_id: friendshipId }, { p_accept: accept }); }
/** Ends a friendship, or cancels a request that is still pending. */
export async function removeFriend(userId: string) { return call("remove_friend", { p_user: userId }); }
export async function blockUser(userId: string) { return call("block_user", { p_user: userId }); }
export async function unblockUser(userId: string) { return call("unblock_user", { p_user: userId }); }
