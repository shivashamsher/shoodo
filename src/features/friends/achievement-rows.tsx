import { Award } from "lucide-react";
import { formatDay } from "@/lib/dates";
export function AchievementRows({ items }: { items: { id: string; name: string; earned_at: string }[] }) {
  return <ul className="divide-y border-y">{items.map((a) => <li key={a.id} className="flex items-center gap-3 py-2.5"><Award aria-hidden className="size-[18px] shrink-0 text-muted" /><span className="min-w-0 flex-1 truncate">{a.name}</span><time dateTime={a.earned_at} className="num shrink-0 text-sm text-muted">{formatDay(a.earned_at.slice(0, 10), { month: "short", day: "numeric", year: "numeric" })}</time></li>)}</ul>;
}
