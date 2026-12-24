"use client";
import { Flame } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ProgressBar, ProgressRing } from "@/components/ui/progress";
import type { FriendRequest, FriendSummary, Person } from "@/lib/types";
import { plural } from "@/lib/utils";
import { removeFriend, respondRequest, unblockUser } from "./actions";
import { FriendMenu } from "./friend-menu";
import { FocusLine, PersonRow } from "./person";
import { useRun } from "./use-run";

const PAGE = 25;
export function FriendList({ friends }: { friends: FriendSummary[] }) {
  const [shown, setShown] = useState(PAGE);
  // Whoever is focusing right now comes first; otherwise alphabetical, never by performance.
  const sorted = [...friends].sort((a, b) => Number(b.focus?.type === "focus") - Number(a.focus?.type === "focus"));
  return (
    <>
      <ul className="divide-y border-y">{sorted.slice(0, shown).map((f) => <FriendRow key={f.id} friend={f} />)}</ul>
      {friends.length > shown && <Button variant="secondary" size="sm" className="mt-4" onClick={() => setShown((n) => n + PAGE)}>Show more friends</Button>}
    </>
  );
}

function FriendRow({ friend: f }: { friend: FriendSummary }) {
  const day = f.today; const label = `${f.display_name}, today`;
  return (
    <li className="group relative grid grid-cols-[auto_minmax(0,1fr)_auto_auto_auto] items-center gap-x-3 py-3 md:grid-cols-[auto_minmax(0,1fr)_3.5rem_11rem_auto] md:gap-x-5">
      <Avatar person={f} size={40} />
      <div className="min-w-0">
        <Link href={`/app/friends/${f.username}`} className="block truncate font-medium underline-offset-4 group-hover:underline after:absolute after:inset-0">{f.display_name}</Link>
        <div className="truncate text-sm text-muted">{f.focus ? <FocusLine focus={f.focus} /> : `@${f.username}`}</div>
      </div>
      {day ? (
        <>
          <span className="num flex items-center gap-1 font-medium" title={`${plural(f.current ?? 0, "day")} streak`}><Flame aria-hidden className={f.current ? "size-4 text-flame" : "size-4 text-faint"} />{f.current ?? 0}<span className="sr-only">-day streak</span></span>
          <div className="max-md:hidden">{day.total > 0 ? <span className="flex items-center gap-3"><ProgressBar pct={day.pct} threshold={day.threshold} label={label} /><span className="num w-10 shrink-0 text-right text-sm">{day.pct}%</span></span> : <span className="text-sm text-muted">Nothing planned today</span>}</div>
          <span className="md:hidden"><ProgressRing pct={day.pct} threshold={day.threshold} size={42} stroke={4} label={label}><span className="text-[11px] font-medium">{day.total > 0 ? day.pct : "–"}</span></ProgressRing></span>
        </>
      ) : <span className="col-span-2 text-sm text-muted max-md:max-w-20 max-md:text-right">Progress is private</span>}
      <FriendMenu person={f} className="relative z-10 max-md:-mr-2" />
    </li>
  );
}

export function Requests({ incoming, outgoing }: { incoming: FriendRequest[]; outgoing: FriendRequest[] }) {
  return (
    <ul className="divide-y rounded-md border bg-surface px-3">
      {incoming.map((p) => <Incoming key={p.friendship_id} person={p} />)}
      {outgoing.map((p) => <Outgoing key={p.friendship_id} person={p} />)}
    </ul>
  );
}
function Incoming({ person: p }: { person: FriendRequest }) {
  const [run, pending] = useRun();
  return (
    <PersonRow person={p}>
      <Button size="sm" variant="secondary" disabled={pending} aria-label={`Decline ${p.display_name}'s request`} onClick={() => run(() => respondRequest(p.friendship_id, false))}>Decline</Button>
      <Button size="sm" disabled={pending} aria-label={`Accept ${p.display_name}'s request`} onClick={() => run(() => respondRequest(p.friendship_id, true))}>Accept</Button>
    </PersonRow>
  );
}
function Outgoing({ person: p }: { person: FriendRequest }) {
  const [run, pending] = useRun();
  return <PersonRow person={p}><span className="text-sm text-muted">Waiting</span><Button size="sm" variant="secondary" disabled={pending} aria-label={`Cancel request to ${p.display_name}`} onClick={() => run(() => removeFriend(p.id))}>Cancel</Button></PersonRow>;
}

export function BlockedList({ people }: { people: Person[] }) {
  return (
    <details className="mt-10">
      <summary className="min-h-9 text-sm text-muted hover:text-ink">Blocked people ({people.length})</summary>
      <ul className="mt-2 divide-y border-y">{people.map((p) => <Blocked key={p.id} person={p} />)}</ul>
    </details>
  );
}
function Blocked({ person: p }: { person: Person }) {
  const [run, pending] = useRun();
  return <PersonRow person={p}><Button size="sm" variant="secondary" disabled={pending} aria-label={`Unblock ${p.display_name}`} onClick={() => run(() => unblockUser(p.id))}>Unblock</Button></PersonRow>;
}
