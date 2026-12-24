import { Avatar } from "@/components/ui/avatar";
import type { Person } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { LiveRoom, Presence } from "./use-room";
const STATUS: Record<Presence, [string, string]> = { focusing: ["🟢", "Focusing"], break: ["☕", "On break"], away: ["⚪", "Away"], offline: ["🔴", "Offline"] };
/** People sit side by side under the timer. On phones they become a list. */
export function Seats({ live, me, myTask }: { live: LiveRoom; me: Person; myTask: string | null }) {
  const { room, presenceOf } = live; const couple = room.room_type === "couple";
  const order: Record<Presence, number> = { focusing: 0, break: 0, away: 0, offline: 1 };
  const people = room.members.map((m) => ({ ...m, status: presenceOf(m.id), task: m.id === me.id ? myTask : m.focus_task })).sort((a, b) => order[a.status] - order[b.status]);
  return (
    <ul aria-label="People in this room" className={cn("mx-auto grid w-full max-w-md gap-3 sm:flex sm:max-w-4xl sm:flex-wrap sm:justify-center sm:gap-x-6 sm:gap-y-5", couple && "sm:gap-x-16")}>
      {people.map((p) => { const [emoji, label] = STATUS[p.status]; return (
        <li key={p.id} data-status={p.status} className={cn("flex min-w-0 animate-rise items-center gap-3 sm:w-32 sm:flex-col sm:gap-1.5 sm:text-center", couple && "sm:w-44")}>
          <Avatar person={p} size={couple ? 56 : 40} className={cn("transition-opacity duration-300", p.status === "offline" && "opacity-45")} />
          <div className="min-w-0 flex-1 sm:w-full"><p className="truncate text-sm font-medium">{p.display_name}{p.id === me.id && <span className="font-normal text-muted"> (you)</span>}</p>
            <p className="text-xs text-muted"><span aria-hidden className="mr-1 text-[0.6rem]">{emoji}</span>{label}</p>
            {p.task && p.status !== "offline" && <p title={p.task} className="mt-0.5 line-clamp-2 text-xs break-words"><span className="sr-only">Focusing on </span>{p.task}</p>}</div>
        </li>); })}
    </ul>
  );
}
