"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Segmented, Select, Textarea, Toggle } from "@/components/ui/field";
import { addDays } from "@/lib/dates";
import { CATEGORIES, PRIORITIES, type Category, type Priority, type Task } from "@/lib/types";
import { createTask, updateTask } from "./actions";
import { CATEGORY_LABEL, PRIORITY_LABEL } from "./labels";
export function TaskDialog({ open, onOpenChange, task, today, defaultDate }: { open: boolean; onOpenChange: (v: boolean) => void; task?: Task; today: string; defaultDate?: string | null }) {
  return <Dialog open={open} onOpenChange={onOpenChange} title={task ? "Edit task" : "New task"}><Form task={task} today={today} defaultDate={defaultDate === undefined ? today : defaultDate} close={() => onOpenChange(false)} /></Dialog>;
}
function Form({ task, today, defaultDate, close }: { task?: Task; today: string; defaultDate: string | null; close: () => void }) {
  const [title, setTitle] = useState(task?.title ?? ""); const [description, setDescription] = useState(task?.description ?? "");
  const [category, setCategory] = useState<Category>(task?.category ?? "personal"); const [priority, setPriority] = useState<Priority>(task?.priority ?? "medium");
  const [due, setDue] = useState(task ? (task.due_date ?? "") : (defaultDate ?? "")); const [isPrivate, setPrivate] = useState(task?.is_private ?? false);
  const [error, setError] = useState<string>(); const [pending, start] = useTransition();
  const save = (e: React.FormEvent) => {
    e.preventDefault(); if (!title.trim()) return setError("Give the task a name.");
    start(async () => {
      const input = { title, description, category, priority, due_date: due || null, is_private: isPrivate };
      const r = task ? await updateTask(task.id, input) : await createTask(input);
      if (r.ok) { toast(task ? "Task saved" : "Task added"); close(); } else setError(r.error);
    });
  };
  return (
    <form onSubmit={save} className="grid gap-4" noValidate>
      <Field label="Task" error={error}>{(a) => <Input {...a} autoFocus value={title} maxLength={200} onChange={(e) => { setTitle(e.target.value); setError(undefined); }} placeholder="Finish chapter 4 notes" />}</Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Category">{(a) => <Select {...a} value={category} onChange={(e) => setCategory(e.target.value as Category)}>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</Select>}</Field>
        <Field label="Due date">{(a) => <Input {...a} type="date" value={due} onChange={(e) => setDue(e.target.value)} />}</Field>
      </div>
      <div className="-mt-1 flex flex-wrap gap-1">{([["Today", today], ["Tomorrow", addDays(today, 1)], ["No date", ""]] as const).map(([l, v]) => <Button key={l} variant="ghost" size="sm" aria-pressed={due === v} className="aria-pressed:bg-hover aria-pressed:text-ink" onClick={() => setDue(v)}>{l}</Button>)}</div>
      <div className="grid justify-items-start gap-1.5"><span className="text-sm font-medium" aria-hidden>Priority</span><Segmented label="Priority" value={priority} onChange={setPriority} options={PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABEL[p] }))} /></div>
      <Field label="Notes" hint="Friends never see your notes.">{(a) => <Textarea {...a} value={description} maxLength={5000} onChange={(e) => setDescription(e.target.value)} />}</Field>
      <Toggle label="Private task" hint="Hides the title from friends. It still counts toward your day." checked={isPrivate} onChange={setPrivate} />
      <div className="flex justify-end gap-2"><Button variant="secondary" onClick={close}>Cancel</Button><Button type="submit" disabled={pending}>{pending ? "Saving…" : task ? "Save changes" : "Add task"}</Button></div>
    </form>
  );
}
