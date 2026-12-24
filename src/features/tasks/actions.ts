"use server";
import { refresh } from "next/cache";
import { z } from "zod";
import { action, must } from "@/lib/data";
import { CATEGORIES, PRIORITIES, type Result } from "@/lib/types";
const id = z.uuid();
const taskInput = z.object({
  title: z.string().trim().min(1).max(200), description: z.string().max(5000).default(""), category: z.enum(CATEGORIES), priority: z.enum(PRIORITIES),
  due_date: z.iso.date().nullable(), is_private: z.boolean().default(false),
});
export type TaskInput = z.input<typeof taskInput>;
const invalid = { ok: false, error: "Some of that isn't valid. Check it and try again." } as const;
async function done<T>(r: Promise<Result<T>>) { const x = await r; refresh(); return x; }

export async function createTask(input: TaskInput): Promise<Result> {
  const p = taskInput.safeParse(input); if (!p.success) return invalid;
  return done(action(async (db) => { const { error } = await db.from("tasks").insert(p.data); if (error) throw error; }));
}
/** Row-level security limits every change below to the signed-in person's own tasks. */
export async function updateTask(taskId: string, input: Partial<TaskInput> & { completed?: boolean }): Promise<Result> {
  const p = taskInput.partial().extend({ completed: z.boolean().optional() }).safeParse(input);
  if (!p.success || !id.safeParse(taskId).success) return invalid;
  // Zod fills defaults even for partial input; only send what the caller actually changed.
  const patch = Object.fromEntries(Object.entries(p.data).filter(([k]) => k in input));
  return done(action(async (db) => { if (!must(await db.from("tasks").update(patch).eq("id", taskId).select("id")).length) throw { message: "task_not_found" }; }));
}
export async function deleteTask(taskId: string): Promise<Result> {
  if (!id.safeParse(taskId).success) return invalid;
  return done(action(async (db) => { const { error } = await db.from("tasks").delete().eq("id", taskId); if (error) throw error; }));
}
export async function moveTasksTo(ids: string[], date: string): Promise<Result> {
  const p = z.object({ ids: z.array(id).min(1).max(200), date: z.iso.date() }).safeParse({ ids, date }); if (!p.success) return invalid;
  return done(action(async (db) => { const { error } = await db.from("tasks").update({ due_date: p.data.date }).in("id", p.data.ids); if (error) throw error; }));
}
