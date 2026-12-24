"use client";
import { Search } from "lucide-react";
import { useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { friendlyError } from "@/lib/errors";
import { browserRpc } from "@/lib/supabase/client";
import type { SearchResult } from "@/lib/types";
import { plural } from "@/lib/utils";
import { removeFriend, respondRequest, sendRequest } from "./actions";
import { PersonRow } from "./person";
import { useRun } from "./use-run";

const SEARCH_ID = "find-friends";
type Found = { term: string; people: SearchResult[] } | { term: string; error: string };

export function FindFriends({ username }: { username: string }) {
  const [q, setQ] = useState(""); const [found, setFound] = useState<Found | null>(null); const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined); const latest = useRef(0);

  function search(value: string) {
    setQ(value); clearTimeout(timer.current);
    const id = ++latest.current; const term = value.trim().replace(/^@/, "");
    if (term.length < 2) { setFound(null); setBusy(false); return; }
    setBusy(true);
    timer.current = setTimeout(async () => {
      let next: Found;
      try { next = { term, people: await browserRpc<SearchResult[]>("search_users", { q: term }) }; }
      catch (e) { next = { term, error: friendlyError(e) }; }
      if (id === latest.current) { setFound(next); setBusy(false); } // otherwise a newer search has replaced this one
    }, 250);
  }
  const change = (id: string, relation: SearchResult["relation"]) => setFound((f) => f && "people" in f ? { ...f, people: f.people.map((p) => (p.id === id ? { ...p, relation } : p)) } : f);
  const people = found && "people" in found ? found.people : null;

  return (
    <search className="block">
      <label htmlFor={SEARCH_ID} className="sr-only">Find people by name or username</label>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-muted" />
        <Input id={SEARCH_ID} type="search" value={q} onChange={(e) => search(e.target.value)} placeholder="Find people by name or username" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={50} className="pl-10" aria-describedby={`${SEARCH_ID}-hint`} />
      </div>
      <p id={`${SEARCH_ID}-hint`} className="mt-1.5 text-sm text-muted">Friends can find you as <span className="font-medium text-ink">@{username}</span></p>
      <p role="status" className="sr-only">{busy ? "Searching" : people ? `${plural(people.length, "person", "people")} found` : ""}</p>
      {found && (
        <div className={busy ? "mt-3 opacity-60 transition-opacity duration-150" : "mt-3 transition-opacity duration-150"}>
          {"error" in found ? <p role="alert" className="text-sm text-bad">{found.error}</p>
            : found.people.length === 0 ? <p className="py-2 text-muted">No one matches “{found.term}”. Ask your friend for their exact username.</p>
            : <ul aria-label="Search results" className="divide-y rounded-md border bg-surface px-3">{found.people.map((p) => <FoundPerson key={p.id} person={p} onChange={(r) => change(p.id, r)} />)}</ul>}
        </div>
      )}
    </search>
  );
}

function FoundPerson({ person: p, onChange }: { person: SearchResult; onChange: (r: SearchResult["relation"]) => void }) {
  const [run, pending] = useRun(); const name = p.display_name;
  return (
    <PersonRow person={p}>
      {p.relation === "none" && <Button size="sm" disabled={pending} aria-label={`Add ${name} as a friend`} onClick={() => run(() => sendRequest(p.id), (r) => onChange(r === "friend" ? "friend" : "sent"))}>Add friend</Button>}
      {p.relation === "sent" && <><span className="text-sm text-muted max-sm:sr-only">Request sent</span><Button size="sm" variant="secondary" disabled={pending} aria-label={`Cancel request to ${name}`} onClick={() => run(() => removeFriend(p.id), () => onChange("none"))}>Cancel</Button></>}
      {p.relation === "received" && <Button size="sm" disabled={pending} aria-label={`Accept ${name}'s request`} onClick={() => run(() => respondRequest(p.friendship_id!, true), () => onChange("friend"))}>Accept</Button>}
      {p.relation === "friend" && <ButtonLink size="sm" variant="secondary" href={`/app/friends/${p.username}`} aria-label={`View ${name}'s profile`}>View profile</ButtonLink>}
    </PersonRow>
  );
}

/** Puts the cursor in the search box: the empty state's call to action. */
export function FindFriendsButton() {
  return <Button onClick={() => { const el = document.getElementById(SEARCH_ID); el?.scrollIntoView({ block: "center" }); el?.focus(); }}>Find friends</Button>;
}
