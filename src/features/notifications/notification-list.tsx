"use client";
import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/avatar";
import { Button, IconButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { timeAgo } from "@/lib/dates";
import type { Notification } from "@/lib/types";
import { dismiss, loadOlder, markRead } from "./actions";
import { describe } from "./copy";

const PAGE = 30;
const unreadIds = (l: Notification[]) => l.filter((n) => !n.read).map((n) => n.id);
/** Opening the page marks everything read, but what was new stays marked until you leave. */
export function NotificationList({ initial, names }: { initial: Notification[]; names: Record<string, string> }) {
  const [older, setOlder] = useState<Notification[]>([]); const [lastSize, setLastSize] = useState(initial.length); const [gone, setGone] = useState<string[]>([]);
  const [fresh, setFresh] = useState(() => unreadIds(initial)); const [loading, start] = useTransition();
  const arrived = unreadIds(initial).filter((id) => !fresh.includes(id));
  if (arrived.length) setFresh([...fresh, ...arrived]);
  const hasUnread = initial.some((n) => !n.read);
  useEffect(() => { if (hasUnread) void markRead(); }, [hasUnread]);

  const items = [...new Map([...older, ...initial].map((n) => [n.id, n])).values()].filter((n) => !gone.includes(n.id)).sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0));
  const remove = (n: Notification, i: number) => {
    const next = items[i + 1] ?? items[i - 1];
    setGone((g) => [...g, n.id]);
    requestAnimationFrame(() => document.getElementById(next ? `dismiss-${next.id}` : "main")?.focus());
    start(async () => { const r = await dismiss(n.id); if (!r.ok) { setGone((g) => g.filter((x) => x !== n.id)); toast.error(r.error); } });
  };
  // Rows written together share a timestamp, so ask from just after the oldest one and drop repeats.
  const more = () => start(async () => {
    const r = await loadOlder(new Date(new Date(items[items.length - 1].created_at).getTime() + 1).toISOString());
    if (!r.ok) { toast.error(r.error); return; }
    setLastSize(r.data.length); setOlder((o) => [...o, ...r.data]);
  });
  if (!items.length) return <EmptyState title="You're all caught up." body="Streak updates, friend requests and room invites show up here." />;
  const groups = [{ title: "New", list: items.filter((n) => fresh.includes(n.id)) }, { title: "Earlier", list: items.filter((n) => !fresh.includes(n.id)) }].filter((g) => g.list.length);
  return (
    <div className="max-w-2xl">
      {groups.map((g) => (
        <section key={g.title} aria-label={g.title} className="mb-8">
          <h2 className="mb-1 text-sm font-semibold text-muted">{g.title}</h2>
          <ul>{g.list.map((n) => { const { body, href, Icon } = describe(n, names); return (
            <li key={n.id} className="flex items-center gap-1 border-b last:border-0">
              <Link href={href} className="flex min-w-0 flex-1 items-center gap-3 rounded-md py-3 pr-2 transition-colors duration-150 hover:bg-hover/60">
                <span className="relative">{n.actor ? <Avatar person={n.actor} size={36} /> : <span className="grid size-9 place-items-center rounded-full bg-sunken text-muted ring-1 ring-line"><Icon aria-hidden className="size-[18px]" /></span>}{g.title === "New" && <span aria-hidden className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-ink ring-2 ring-paper" />}</span>
                <span className="min-w-0"><span className="block text-muted">{body}</span><time dateTime={n.created_at} suppressHydrationWarning className="block text-sm text-muted">{timeAgo(n.created_at)}</time></span>
              </Link>
              <IconButton id={`dismiss-${n.id}`} label="Dismiss" onClick={() => remove(n, items.indexOf(n))}><X /></IconButton>
            </li>
          ); })}</ul>
        </section>
      ))}
      {lastSize >= PAGE && <Button variant="secondary" disabled={loading} onClick={more}>{loading ? "Loading…" : "Show more"}</Button>}
    </div>
  );
}
