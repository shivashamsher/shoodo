import { Avatar } from "@/components/ui/avatar";
import type { FocusStatus, Person } from "@/lib/types";
import { cn } from "@/lib/utils";

/** What someone is doing right now, in words. The dot is decoration only. */
export function FocusLine({ focus, className }: { focus: NonNullable<FocusStatus>; className?: string }) {
  const focusing = focus.type === "focus";
  return (
    <span className={cn("flex min-w-0 items-center gap-1.5", className)}>
      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", focusing ? "bg-good" : "border-[1.5px] border-line-strong")} />
      <span className="truncate">{!focusing ? "On a break" : focus.task ? `Focusing on ${focus.task}` : "Focusing"}</span>
    </span>
  );
}

/** A person with actions on the right: search results, requests and blocked people. */
export function PersonRow({ person, children }: { person: Person; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <Avatar person={person} size={36} />
      <span className="min-w-0 flex-1"><span className="block truncate font-medium">{person.display_name}</span><span className="block truncate text-sm text-muted">@{person.username}</span></span>
      <span className="flex shrink-0 items-center gap-1.5">{children}</span>
    </li>
  );
}
