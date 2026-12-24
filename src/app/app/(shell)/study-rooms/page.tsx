import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AvatarGroup } from "@/components/ui/avatar";
import { PageHeader, Section } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { CreateRoom } from "@/features/rooms/create-room";
import { InviteRow } from "@/features/rooms/invites";
import { ROOM_TYPE_LABEL, VISIBILITY } from "@/features/rooms/labels";
import { requireMe, rpc } from "@/lib/data";
import type { RoomCard, RoomInvite } from "@/lib/types";
export const metadata: Metadata = { title: "Study Rooms" };
const status = (r: RoomCard) => (r.timer_status === "paused" ? "Paused" : r.timer_status === "running" ? (r.timer_type === "focus" ? "Focusing now" : "On a break") : null);
export default async function Page() {
  const [{ settings }, { rooms, invites }] = await Promise.all([requireMe(), rpc<{ rooms: RoomCard[]; invites: RoomInvite[] }>("get_rooms")]);
  const defaults = { type: settings.default_room_type, max: settings.default_room_max };
  return (
    <>
      <PageHeader title="Study Rooms" description="One timer, everyone in sync.">{rooms.length > 0 && <CreateRoom defaults={defaults} />}</PageHeader>
      {invites.length > 0 && <Section title="Invitations"><ul className="divide-y border-y">{invites.map((i) => <InviteRow key={i.id} invite={i} />)}</ul></Section>}
      {rooms.length === 0 ? <EmptyState title="Create a room and focus together." body="Share a timer, a soundscape and a goal with friends. Everyone sees the same countdown." action={<CreateRoom defaults={defaults} label="Create a room" />} /> : (
        <Section title="Your rooms"><ul className="divide-y border-y">{rooms.map((r) => { const s = status(r); return (
          <li key={r.id}><Link href={`/app/study-rooms/${r.id}`} className="group -mx-2 flex min-h-16 items-center gap-4 rounded-md px-2 py-3 transition-colors duration-150 hover:bg-hover">
            <div className="min-w-0 flex-1"><p className="truncate font-medium">{r.name}</p><p className="text-sm text-muted">{ROOM_TYPE_LABEL[r.room_type]} · {VISIBILITY[r.visibility].label}{s && <span className="font-medium text-ink"> · {s}</span>}</p></div>
            <AvatarGroup people={r.members} max={4} /><ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
          </Link></li>); })}</ul></Section>
      )}
    </>
  );
}
