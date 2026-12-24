"use client";
import { Check, Copy, UserMinus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/avatar";
import { Button, ButtonLink, IconButton } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/states";
import { friendlyError } from "@/lib/errors";
import { browserRpc } from "@/lib/supabase/client";
import type { FriendsData, Person, Visibility } from "@/lib/types";
import { VISIBILITY } from "./labels";
import type { LiveRoom } from "./use-room";
type P = { live: LiveRoom; me: Person; open: boolean; onOpenChange: (v: boolean) => void };

function FriendList({ live }: { live: LiveRoom }) {
  const [friends, setFriends] = useState<Person[] | null>(null); const [asked, setAsked] = useState<string[]>([]); const { room } = live;
  useEffect(() => { let on = true; browserRpc<FriendsData>("get_friends").then((d) => { if (on) setFriends(d.friends); }, (e) => { if (on) { setFriends([]); toast.error(friendlyError(e)); } }); return () => { on = false; }; }, []);
  const invite = async (p: Person) => { try { await browserRpc("invite_to_room", { p_room: room.id, p_user: p.id }); setAsked((a) => [...a, p.id]); } catch (e) { toast.error(friendlyError(e)); } };
  if (!friends) return <Skeleton className="h-24" />;
  const list = friends.filter((f) => !room.members.some((m) => m.id === f.id));
  if (!list.length) return <p className="text-sm text-muted">{friends.length ? "All your friends are already here." : "Friends you add will show up here."}{!friends.length && <ButtonLink href="/app/friends" size="sm" variant="secondary" className="ml-3">Find friends</ButtonLink>}</p>;
  return <ul className="max-h-[40dvh] divide-y overflow-y-auto">{list.map((f) => <li key={f.id} className="flex items-center gap-3 py-2"><Avatar person={f} /><span className="min-w-0 flex-1 truncate">{f.display_name}</span><Button size="sm" variant="secondary" disabled={asked.includes(f.id)} onClick={() => invite(f)}>{asked.includes(f.id) ? <><Check aria-hidden />Invited</> : "Invite"}</Button></li>)}</ul>;
}
export function InviteDialog({ live, me, open, onOpenChange }: P) {
  const { room } = live; const [copied, setCopied] = useState(false); const full = room.members.length >= room.max_participants;
  const url = room.invite_code && typeof window !== "undefined" ? `${window.location.origin}/invite/${room.invite_code}` : null;
  const copy = async () => { try { await navigator.clipboard.writeText(url!); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { toast.error("Couldn't copy. Select the link and copy it instead."); } };
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Invite people" description={full ? "Every seat is taken right now." : `${room.max_participants - room.members.length} of ${room.max_participants} seats free`}>
      <div className="grid gap-5">
        {url ? <div className="grid gap-1.5"><p className="text-sm font-medium">Room link</p><div className="flex gap-2"><Input readOnly aria-label="Room link" value={url} onFocus={(e) => e.currentTarget.select()} /><Button variant="secondary" onClick={copy}>{copied ? <Check aria-hidden /> : <Copy aria-hidden />}{copied ? "Copied" : "Copy"}</Button></div></div>
          : room.owner_id === me.id && <div className="flex items-center justify-between gap-4"><p className="text-sm text-muted">Only people you invite can join.</p><Button size="sm" variant="secondary" onClick={() => live.change("update_room", { p_name: room.name, p_description: room.description, p_visibility: "link", p_goal: room.shared_goal })}>Create a link</Button></div>}
        <div className="grid gap-2"><p className="text-sm font-medium">Friends</p>{open && <FriendList live={live} />}</div>
      </div>
    </Dialog>
  );
}
export function SettingsDialog({ live, me, open, onOpenChange, onClosed }: P & { onClosed: () => void }) {
  const { room } = live; const [visibility, setVisibility] = useState<Visibility>(room.visibility); const [closing, setClosing] = useState(false); const [removing, setRemoving] = useState<Person | null>(null);
  const others = room.members.filter((m) => m.id !== me.id);
  const save = async (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); const s = (k: string) => String(f.get(k) ?? "").trim(); if (!s("name")) return; if (await live.change("update_room", { p_name: s("name"), p_description: s("description"), p_visibility: visibility, p_goal: s("goal") })) onOpenChange(false); };
  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange} title="Room settings">
        <form onSubmit={save} className="grid gap-4">
          <Field label="Room name">{(a) => <Input {...a} name="name" required maxLength={60} defaultValue={room.name} />}</Field>
          <Field label="Shared goal">{(a) => <Input {...a} name="goal" maxLength={140} defaultValue={room.shared_goal} />}</Field>
          <Field label="Description">{(a) => <Textarea {...a} name="description" maxLength={300} defaultValue={room.description} />}</Field>
          <Field label="Who can join" hint={room.visibility === "link" && visibility !== "link" ? "Links you already shared will stop working." : VISIBILITY[visibility].hint}>{(a) => <Select {...a} value={visibility} onChange={(e) => setVisibility(e.target.value as Visibility)}>{(Object.keys(VISIBILITY) as Visibility[]).map((v) => <option key={v} value={v}>{VISIBILITY[v].label}</option>)}</Select>}</Field>
          <Button type="submit" className="justify-self-end">Save changes</Button>
        </form>
        {others.length > 0 && <div className="mt-6 border-t pt-4"><p className="mb-1 text-sm font-medium">People</p><ul>{others.map((m) => <li key={m.id} className="flex items-center gap-3 py-1.5"><Avatar person={m} size={28} /><span className="min-w-0 flex-1 truncate">{m.display_name}</span><IconButton label={`Remove ${m.display_name}`} onClick={() => setRemoving(m)}><UserMinus /></IconButton></li>)}</ul></div>}
        <div className="mt-4 flex items-center justify-between gap-4 border-t pt-4"><p className="text-sm text-muted">Closing the room ends it for everyone.</p><Button variant="danger" size="sm" onClick={() => setClosing(true)}>Close room</Button></div>
      </Dialog>
      <ConfirmDialog open={closing} onOpenChange={setClosing} title={`Close ${room.name}?`} body="Everyone will be sent out and nobody can come back. Focus time already earned is kept." confirm="Close room" onConfirm={async () => { try { await browserRpc("archive_room", { p_room: room.id }); onClosed(); } catch (e) { toast.error(friendlyError(e)); } }} />
      <ConfirmDialog open={removing !== null} onOpenChange={(v) => !v && setRemoving(null)} title={`Remove ${removing?.display_name}?`} body="They'll leave the room now. You can invite them again later." confirm="Remove" onConfirm={() => void live.change("remove_room_member", { p_user: removing!.id })} />
    </>
  );
}
export function LeaveDialog({ live, me, open, onOpenChange, onLeft }: P & { onLeft: () => void }) {
  const { room } = live; const heir = room.members.find((m) => m.id !== me.id);
  const body = !heir ? "You're the last person here, so the room will close." : room.owner_id === me.id ? `${heir.display_name} will take over as owner. You'll need an invite or the link to come back.` : "You'll need an invite or the link to come back.";
  return <ConfirmDialog open={open} onOpenChange={onOpenChange} title={`Leave ${room.name}?`} body={body} confirm="Leave room" onConfirm={async () => { try { await browserRpc("leave_room", { p_room: room.id }); onLeft(); } catch (e) { toast.error(friendlyError(e)); } }} />;
}
