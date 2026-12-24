"use client";
import { Check, ChevronDown, Plus } from "lucide-react";
import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/field";
import { friendlyError } from "@/lib/errors";
import { browserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
export type FocusTask = { id: string; title: string };

/** The one task you are working on now. Shared by solo focus and study rooms. */
export function useFocusTask(userId: string, initial: FocusTask[], saved: string | null, today: string, preselect?: string | null) {
  const [tasks, setTasks] = useState(initial); const wanted = preselect && initial.some((t) => t.id === preselect) ? preselect : null;
  const [id, setId] = useState(wanted ?? saved); const task = tasks.find((t) => t.id === id) ?? null;
  const save = useCallback(async (next: string | null) => { const { error } = await browserClient().from("user_settings").update({ focus_task_id: next }).eq("user_id", userId); if (error) throw error; }, [userId]);
  const pick = async (next: string | null) => { const before = id; setId(next); try { await save(next); } catch (e) { setId(before); toast.error(friendlyError(e)); } };
  const applyLink = useEffectEvent(() => { if (!wanted) return; window.history.replaceState(null, "", window.location.pathname); if (wanted !== saved) void save(wanted).catch((e) => toast.error(friendlyError(e))); });
  useEffect(() => applyLink(), []);
  const add = async (title: string) => {
    const { data, error } = await browserClient().from("tasks").insert({ title, due_date: today }).select("id,title").single();
    if (error) { toast.error(friendlyError(error)); return false; }
    const t = data as FocusTask; setTasks((l) => [t, ...l]); await pick(t.id); return true;
  };
  const complete = async () => {
    if (!task) return;
    const { error } = await browserClient().from("tasks").update({ completed: true }).eq("id", task.id);
    if (error) { toast.error(friendlyError(error)); return; }
    toast.success(`Done: ${task.title}`); await pick(null); setTasks((l) => l.filter((t) => t.id !== task.id));
  };
  return { tasks, task, pick, add, complete };
}

export function FocusTaskPicker({ focus: { tasks, task, pick, add } }: { focus: ReturnType<typeof useFocusTask> }) {
  const [open, setOpen] = useState(false); const [title, setTitle] = useState("");
  const choose = (id: string | null) => { void pick(id); setOpen(false); };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="group mx-auto flex min-h-11 max-w-full items-center gap-2 rounded-md px-3 py-1.5 text-left transition-colors duration-150 hover:bg-hover">
        {task ? <span className="min-w-0"><span className="block text-center text-sm text-muted">Focusing on</span><span className="line-clamp-2 text-center font-medium break-words">{task.title}</span></span> : <span className="text-muted">Choose what to focus on</span>}
        <ChevronDown aria-hidden className="size-4 shrink-0 text-muted" />
      </button>
      <Dialog open={open} onOpenChange={setOpen} title="What are you focusing on?">
        <form className="mb-3 flex gap-2" onSubmit={async (e) => { e.preventDefault(); const t = title.trim(); if (t && (await add(t))) { setTitle(""); setOpen(false); } }}>
          <Input aria-label="New task for today" placeholder="Add a task for today" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
          <Button type="submit" variant="secondary" disabled={!title.trim()}><Plus aria-hidden />Add</Button>
        </form>
        <ul className="-mx-2 max-h-[45dvh] overflow-y-auto">
          {tasks.map((t) => <li key={t.id}><button type="button" aria-pressed={t.id === task?.id} onClick={() => choose(t.id)} className={cn("flex min-h-11 w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-hover", t.id === task?.id && "font-medium")}><Check aria-hidden className={cn("size-4 shrink-0", t.id !== task?.id && "invisible")} /><span className="min-w-0 break-words">{t.title}</span></button></li>)}
          {tasks.length === 0 && <li className="px-2 py-3 text-muted">Nothing planned yet. Add your first task above.</li>}
          {task && <li className="mt-1 border-t pt-1"><button type="button" onClick={() => choose(null)} className="min-h-11 w-full rounded-md px-2 text-left text-muted hover:bg-hover">No specific task</button></li>}
        </ul>
      </Dialog>
    </>
  );
}
