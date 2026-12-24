"use client";
import { SendHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import type { Person } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { LiveRoom } from "./use-room";
const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
/** Focus first, communication second: plain text, no threads, no typing indicators. */
export function Chat({ live, me, draft, setDraft }: { live: LiveRoom; me: Person; draft: string; setDraft: (s: string) => void }) {
  const { room, messages, sending, hasMore, phase } = live; const box = useRef<HTMLDivElement>(null); const pinned = useRef(true); const [older, setOlder] = useState(false);
  const names = new Map(messages.filter((m) => m.author).map((m) => [m.user_id, m.author!])); for (const p of room.members) names.set(p.id, p.display_name);
  const last = messages.at(-1)?.id;
  useEffect(() => { const el = box.current; if (el && pinned.current) el.scrollTop = el.scrollHeight; }, [last, sending.length]);
  const submit = async (e: React.FormEvent) => { e.preventDefault(); const text = draft.trim(); if (!text) return; pinned.current = true; setDraft(""); if (!(await live.send(text))) setDraft(text); };
  const loadOlder = async () => { const el = box.current; const before = el?.scrollHeight ?? 0; setOlder(true); await live.loadOlder(); setOlder(false); requestAnimationFrame(() => { if (el) el.scrollTop += el.scrollHeight - before; }); };
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={box} role="log" aria-label="Messages" aria-live={phase === "focus" ? "off" : "polite"} tabIndex={0} onScroll={(e) => { const el = e.currentTarget; pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">
        {hasMore && <Button size="sm" variant="ghost" onClick={loadOlder} disabled={older} className="mx-auto mb-2 flex">{older ? "Loading…" : "Load earlier"}</Button>}
        {messages.length + sending.length === 0 && <p className="py-6 text-center text-sm text-muted">Say hello, then get to work.</p>}
        <ol className="grid gap-0.5">
          {messages.map((m, i) => { const prev = messages[i - 1]; const first = !prev || prev.user_id !== m.user_id || new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() > 300_000;
            return <li key={m.id} className={cn(first && i > 0 && "mt-3")}>{first && <p className="flex items-baseline gap-2 text-sm"><span className="truncate font-semibold">{m.user_id === me.id ? "You" : names.get(m.user_id) ?? "Someone who left"}</span><time dateTime={m.created_at} suppressHydrationWarning className="shrink-0 text-xs text-muted">{time.format(new Date(m.created_at))}</time></p>}<p className="[overflow-wrap:anywhere] whitespace-pre-wrap">{m.message}</p></li>; })}
          {sending.map((p) => <li key={`p${p.key}`} className="[overflow-wrap:anywhere] text-muted">{p.message}</li>)}
        </ol>
      </div>
      <form onSubmit={submit} className="flex gap-1 border-t p-3"><Input aria-label="Message" placeholder="Message the room" maxLength={1000} autoComplete="off" value={draft} onChange={(e) => setDraft(e.target.value)} /><IconButton type="submit" label="Send" disabled={!draft.trim()}><SendHorizontal /></IconButton></form>
    </div>
  );
}
