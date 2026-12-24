"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { action, must } from "@/lib/data";
import type { Result } from "@/lib/types";
import { challengeSchema, type ChallengeInput } from "./schema";

export async function createChallenge(input: ChallengeInput): Promise<Result<string>> {
  const p = challengeSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const r = await action(async (db) => must(await db.rpc("create_challenge", { p_name: p.data.name, p_kind: p.data.kind, p_target: p.data.target, p_days: p.data.days })) as string);
  if (r.ok) revalidatePath("/app/challenges");
  return r;
}
async function change(fn: "join_challenge" | "leave_challenge", id: string): Promise<Result> {
  const r = await action(async (db) => { const { error } = await db.rpc(fn, { p_id: z.uuid().parse(id) }); if (error) throw error; });
  if (r.ok) revalidatePath("/app/challenges");
  return r;
}
export async function joinChallenge(id: string) { return change("join_challenge", id); }
export async function leaveChallenge(id: string) { return change("leave_challenge", id); }
