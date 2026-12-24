"use client";
import { useCallback, useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/dialog";
import type { Result, Task } from "@/lib/types";
import { useUnsavedGuard } from "@/lib/use-unsaved-guard";
import { createTask, deleteTask, moveTasksTo, updateTask, type TaskInput } from "./actions";
import { TaskDialog } from "./task-dialog";
type Change = { type: "patch"; id: string; patch: Partial<Task> } | { type: "remove"; id: string } | { type: "add"; task: Task };
const apply = (list: Task[], c: Change) => c.type === "patch" ? list.map((t) => (t.id === c.id ? { ...t, ...c.patch } : t)) : c.type === "remove" ? list.filter((t) => t.id !== c.id) : [...list, c.task];
/** Task changes that show instantly and roll back with a message if saving fails. */
export function useTasks(initial: Task[], today: string) {
  const [tasks, change] = useOptimistic(initial, apply); const [saving, start] = useTransition(); useUnsavedGuard(saving);
  const [editing, setEditing] = useState<Task>(); const [creating, setCreating] = useState(false); const [deleting, setDeleting] = useState<Task>();
  const run = useCallback((c: Change, save: () => Promise<Result>) => start(async () => {
    change(c);
    try { const r = await save(); if (!r.ok) toast(r.error); } catch { toast("You seem to be offline. That change wasn't saved."); }
  }), [change]);
  const toggle = useCallback((t: Task, completed: boolean) => run({ type: "patch", id: t.id, patch: { completed } }, () => updateTask(t.id, { completed })), [run]);
  const move = useCallback((t: Task, date: string) => run({ type: "patch", id: t.id, patch: { due_date: date } }, () => moveTasksTo([t.id], date)), [run]);
  const add = useCallback((i: TaskInput) => run({ type: "add", task: { id: `tmp-${crypto.randomUUID()}`, description: "", is_private: false, completed: false, completed_at: null, created_at: new Date().toISOString(), ...i } }, () => createTask(i)), [run]);
  const dialogs = (
    <>
      {editing && <TaskDialog open task={editing} today={today} onOpenChange={() => setEditing(undefined)} />}
      {creating && <TaskDialog open today={today} onOpenChange={setCreating} />}
      <ConfirmDialog open={!!deleting} onOpenChange={() => setDeleting(undefined)} title="Delete this task?" body={`“${deleting?.title ?? ""}” will be gone for good.`} confirm="Delete task" onConfirm={() => { if (deleting) run({ type: "remove", id: deleting.id }, () => deleteTask(deleting.id)); }} />
    </>
  );
  return { tasks, saving, add, row: { onToggle: toggle, onMove: move, onEdit: setEditing, onDelete: setDeleting }, openCreate: () => setCreating(true), dialogs };
}
