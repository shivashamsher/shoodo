"use client";
import { CalendarArrowUp, Check, ChevronsUp, Ellipsis, Lock, Minus, ChevronDown, Pencil, Sun, Timer, Trash2 } from "lucide-react";
import Link from "next/link";
import { memo } from "react";
import { IconButton } from "@/components/ui/button";
import { Menu, MenuItem, MenuSeparator } from "@/components/ui/menu";
import { addDays, relativeDay } from "@/lib/dates";
import type { Priority, Task } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CATEGORY_LABEL, PRIORITY_LABEL } from "./labels";
const icons = { high: ChevronsUp, medium: Minus, low: ChevronDown };
export function PriorityMark({ priority }: { priority: Priority }) { const I = icons[priority]; return <span title={`${PRIORITY_LABEL[priority]} priority`} className={cn("inline-flex items-center", priority === "high" ? "text-ink" : "text-faint")}><I aria-hidden className="size-4" strokeWidth={priority === "high" ? 2.75 : 2} /><span className="sr-only">{PRIORITY_LABEL[priority]} priority</span></span>; }
export function TaskCheckbox({ checked, label, onChange, disabled }: { checked: boolean; label: string; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} className="group/c relative grid size-6 shrink-0 place-items-center rounded-full before:absolute before:-inset-2.5">
      <span className={cn("grid size-[22px] place-items-center rounded-full border-[1.5px] border-line-strong transition-colors duration-150 group-hover/c:border-ink", checked && "animate-pop border-ink bg-flame")}><Check aria-hidden strokeWidth={3} className={cn("size-3.5 text-on-flame transition-opacity duration-150", checked ? "opacity-100" : "opacity-0 group-hover/c:text-faint group-hover/c:opacity-100")} /></span>
    </button>
  );
}
type Props = { task: Task; today: string; focused?: boolean; showDate?: boolean; onToggle: (t: Task, v: boolean) => void; onEdit: (t: Task) => void; onDelete: (t: Task) => void; onMove: (t: Task, date: string) => void };
export const TaskRow = memo(function TaskRow({ task, today, focused, showDate = true, onToggle, onEdit, onDelete, onMove }: Props) {
  const saving = task.id.startsWith("tmp-"); const late = !task.completed && task.due_date !== null && task.due_date < today;
  return (
    <li className="group flex min-h-13 items-center gap-3 border-b py-1.5 last:border-0">
      <TaskCheckbox checked={task.completed} label={task.title} disabled={saving} onChange={(v) => onToggle(task, v)} />
      <button type="button" disabled={saving} onClick={() => onEdit(task)} className="min-w-0 flex-1 rounded-sm py-1 text-left">
        <span className="sr-only">Edit </span><span className={cn("line-clamp-2 break-words transition-colors duration-200", task.completed && "text-muted line-through decoration-line-strong")}>{task.title}</span>
        <span className="flex flex-wrap items-center gap-x-2 text-[13px] text-muted">{CATEGORY_LABEL[task.category]}{showDate && task.due_date && <><span aria-hidden>·</span><span className={cn(late && "font-medium text-bad")}>{late && <span className="sr-only">Overdue, </span>}{relativeDay(task.due_date, today)}</span></>}{task.is_private && <Lock aria-label="Private" className="size-3" />}{focused && <span className="font-medium text-ink">Focus task</span>}</span>
      </button>
      <PriorityMark priority={task.priority} />
      {!saving && (
        <Menu trigger={<IconButton label={`Actions for ${task.title}`} className="md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100 md:data-[state=open]:opacity-100"><Ellipsis /></IconButton>}>
          {!task.completed && <MenuItem asChild><Link href={`/app/focus?task=${task.id}`}><Timer />Focus on this</Link></MenuItem>}
          <MenuItem onSelect={() => onEdit(task)}><Pencil />Edit</MenuItem>
          {task.due_date !== today && <MenuItem onSelect={() => onMove(task, today)}><Sun />Move to today</MenuItem>}
          {task.due_date !== addDays(today, 1) && <MenuItem onSelect={() => onMove(task, addDays(today, 1))}><CalendarArrowUp />Move to tomorrow</MenuItem>}
          <MenuSeparator /><MenuItem danger onSelect={() => onDelete(task)}><Trash2 />Delete</MenuItem>
        </Menu>
      )}
    </li>
  );
});
