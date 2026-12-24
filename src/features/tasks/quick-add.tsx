"use client";
import { Plus } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { CATEGORIES, PRIORITIES, type Category, type Priority } from "@/lib/types";
import { useReady } from "@/lib/use-ready";
import type { TaskInput } from "./actions";
import { CATEGORY_LABEL, PRIORITY_LABEL } from "./labels";
const small = "h-8 rounded-sm bg-transparent px-1.5 text-sm text-muted hover:bg-hover hover:text-ink";
export function QuickAdd({ date, onAdd }: { date: string; onAdd: (t: TaskInput) => void }) {
  const [category, setCategory] = useState<Category>("personal"); const [priority, setPriority] = useState<Priority>("medium"); const input = useRef<HTMLInputElement>(null); const ready = useReady();
  const submit = (e: React.FormEvent) => { e.preventDefault(); const box = input.current!; const title = box.value.trim(); if (title) { onAdd({ title, category, priority, due_date: date }); box.value = ""; } box.focus(); };
  // The browser owns the text, so anything typed before the page is ready is kept.
  return (
    <form onSubmit={submit} className="flex items-center gap-2 rounded-md border border-line-strong/60 bg-surface pr-1.5 pl-3 focus-within:border-ink max-md:hidden">
      <Plus aria-hidden className="size-[18px] text-muted" />
      <input ref={input} aria-label="Add a task for today" placeholder="Add a task for today" maxLength={200} className="h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-faint" />
      <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value as Category)} className={small}>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</select>
      <select aria-label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority)} className={small}>{PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}</select>
      <Button type="submit" size="sm" disabled={!ready} className="h-8">Add</Button>
    </form>
  );
}
/** Thumb-reach button on phones. */
export function AddFab({ onClick }: { onClick: () => void }) { return <button type="button" aria-label="Add task" onClick={onClick} className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 grid size-14 place-items-center rounded-full bg-flame text-on-flame shadow-lg shadow-black/20 transition-transform duration-150 active:scale-95 md:hidden"><Plus className="size-6" /></button>; }
