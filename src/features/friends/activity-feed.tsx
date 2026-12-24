"use client";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { timeAgo } from "@/lib/dates";
import { friendlyError } from "@/lib/errors";
import { browserRpc } from "@/lib/supabase/client";
import type { Activity } from "@/lib/types";

const PAGE = 15; // matches get_activity
function sentence(a: Activity) {
  switch (a.kind) {
    case "streak": return `reached a ${a.data.days}-day streak`;
    case "perfect_day": return "completed a perfect day";
    case "tasks": return `completed ${a.data.count} tasks`;
    case "challenge_joined": return `joined ${a.data.challenge}`;
    case "challenge_completed": return `finished ${a.data.challenge}`;
  }
}

/** Milestones only, one page at a time. Older events load on request, never on scroll. */
export function ActivityFeed({ initial, meId }: { initial: Activity[]; meId: string }) {
  const [older, setOlder] = useState<Activity[]>([]); const [more, setMore] = useState(initial.length === PAGE);
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const items = [...initial, ...older];
  async function load() {
    setBusy(true); setError("");
    try { const next = await browserRpc<Activity[]>("get_activity", { p_before: items[items.length - 1].id }); setOlder((o) => [...o, ...next]); setMore(next.length === PAGE); }
    catch (e) { setError(friendlyError(e)); }
    setBusy(false);
  }
  if (!items.length) return <p className="text-sm text-muted">Streak milestones, perfect days and challenges will show up here.</p>;
  return (
    <>
      <ul className="grid gap-4">
        {items.map((a) => (
          <li key={a.id} className="flex gap-2.5 text-sm">
            <Avatar person={a.person} size={28} />
            <p className="min-w-0 pt-0.5 break-words"><span className="font-medium">{a.person.id === meId ? "You" : a.person.display_name}</span> {sentence(a)} <time dateTime={a.created_at} suppressHydrationWarning className="whitespace-nowrap text-muted">{timeAgo(a.created_at)}</time></p>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-3 text-sm text-bad">{error}</p>}
      {more && <Button variant="secondary" size="sm" className="mt-4" disabled={busy} onClick={load}>{busy ? "Loading…" : "Show more"}</Button>}
    </>
  );
}
