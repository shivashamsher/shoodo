"use server";
import { refresh } from "next/cache";
import { z } from "zod";
import { action, must } from "@/lib/data";
import type { Notification, Result } from "@/lib/types";

/** Marks everything read and updates the unread badge in the navigation. */
export async function markRead(): Promise<Result> {
  const r = await action(async (db) => { const { error } = await db.rpc("mark_notifications_read"); if (error) throw error; });
  if (r.ok) refresh();
  return r;
}
export async function dismiss(id: string): Promise<Result> {
  const r = await action(async (db) => { const { error } = await db.from("notifications").delete().eq("id", z.uuid().parse(id)); if (error) throw error; });
  if (r.ok) refresh();
  return r;
}
export async function loadOlder(before: string): Promise<Result<Notification[]>> {
  return action(async (db) => must(await db.rpc("get_notifications", { p_before: z.iso.datetime().parse(before) })) as Notification[]);
}
