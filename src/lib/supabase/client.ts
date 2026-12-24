"use client";
import { createBrowserClient } from "@supabase/ssr";
import { supabaseEnv } from "./env";
/** One shared browser client. Used for realtime rooms, timers and avatar upload. */
let client: ReturnType<typeof createBrowserClient> | undefined;
export function browserClient() {
  if (!client) { const { url, key } = supabaseEnv(); client = createBrowserClient(url, key); }
  return client;
}
/** Calls a database function from the browser, as the signed-in user. Throws on error. */
export async function browserRpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await browserClient().rpc(fn, args);
  if (error) throw error;
  return data as T;
}
