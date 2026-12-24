"use client";
import { Plus, Search } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input, Segmented, Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { CATEGORIES, PRIORITIES, type Task } from "@/lib/types";
import { useFreshDay } from "@/lib/use-fresh-day";
import { cn } from "@/lib/utils";
import { CATEGORY_LABEL, PRIORITY_LABEL } from "./labels";
import type { TaskFilters } from "./queries";
import { AddFab } from "./quick-add";
import { TaskRow } from "./task-row";
import { useTasks } from "./use-tasks";
const sorts = { due: "By due date", priority: "By priority", newest: "Newest first", title: "By title" };
export function TasksView({ tasks: initial, more, filters: f, today, focusId, timezone }: { tasks: Task[]; more: boolean; filters: TaskFilters; today: string; focusId: string | null; timezone: string }) {
  useFreshDay(today, timezone);
  const router = useRouter(); const path = usePathname(); const [loading, start] = useTransition(); const [q, setQ] = useState(f.q); const all = useTasks(initial, today); const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const go = (patch: Partial<TaskFilters>) => { const n = { ...f, q, limit: 50, ...patch }; const p = new URLSearchParams(); if (n.q) p.set("q", n.q); if (n.status !== "open") p.set("status", n.status); if (n.category) p.set("category", n.category); if (n.priority) p.set("priority", n.priority); if (n.sort !== "due") p.set("sort", n.sort); if (n.limit > 50) p.set("limit", String(n.limit)); start(() => router.replace(`${path}${p.size ? `?${p}` : ""}`, { scroll: false })); };
  useEffect(() => () => clearTimeout(timer.current), []);
  const filtered = !!(f.q || f.category || f.priority || f.status !== "open");
  const groups: [string, Task[]][] = f.sort === "due" && f.status === "open" ? ([["Overdue", (t) => !!t.due_date && t.due_date < today], ["Today", (t) => t.due_date === today], ["Upcoming", (t) => !!t.due_date && t.due_date > today], ["No date", (t) => !t.due_date]] as [string, (t: Task) => boolean][]).map(([n, w]) => [n, all.tasks.filter(w)] as [string, Task[]]).filter(([, l]) => l.length) : [["", all.tasks]];
  return (
    <>
      <PageHeader title="Tasks"><Button onClick={all.openCreate} className="max-md:hidden"><Plus />New task</Button></PageHeader>
      <div role="search" className="mb-6 grid gap-3">
        <div className="relative"><Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" /><Input type="search" aria-label="Search tasks" placeholder="Search tasks" className="pl-9" value={q} onChange={(e) => { const v = e.target.value; setQ(v); clearTimeout(timer.current); timer.current = setTimeout(() => go({ q: v }), 250); }} /></div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Status" value={f.status} onChange={(status) => go({ status })} options={[{ value: "open", label: "Open" }, { value: "done", label: "Done" }, { value: "all", label: "All" }]} />
          <div className="grid flex-1 grid-cols-3 gap-2 max-md:basis-full md:max-w-lg md:[&_select]:h-9">
            <Select aria-label="Category" value={f.category} onChange={(e) => go({ category: e.target.value as TaskFilters["category"] })}><option value="">Any category</option>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</Select>
            <Select aria-label="Priority" value={f.priority} onChange={(e) => go({ priority: e.target.value as TaskFilters["priority"] })}><option value="">Any priority</option>{PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}</Select>
            <Select aria-label="Sort by" value={f.sort} onChange={(e) => go({ sort: e.target.value as TaskFilters["sort"] })}>{Object.entries(sorts).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          </div>
        </div>
      </div>
      <div aria-busy={loading} className={cn("transition-opacity duration-150", loading && "opacity-60")}>
        {all.tasks.length === 0 ? (filtered ? <EmptyState title="No tasks match." body="Try a different search or clear the filters." action={<Button variant="secondary" onClick={() => { setQ(""); go({ q: "", status: "open", category: "", priority: "" }); }}>Clear filters</Button>} /> : <EmptyState title="Nothing planned yet." body="Everything you should do, in one place." action={<Button onClick={all.openCreate}>Add your first task</Button>} />)
          : groups.map(([name, list]) => <section key={name} className="mb-7" aria-label={name || "Tasks"}>{name && <h2 className="mb-1 flex items-baseline gap-2 text-sm font-semibold">{name}<span className="num font-normal text-muted">{list.length}</span></h2>}<ul>{list.map((t) => <TaskRow key={t.id} task={t} today={today} focused={t.id === focusId} {...all.row} />)}</ul></section>)}
        {more && <Button variant="secondary" onClick={() => go({ limit: f.limit + 50 })}>Show more</Button>}
      </div>
      <AddFab onClick={all.openCreate} />{all.dialogs}
    </>
  );
}
