"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { RoomInvite } from "@/lib/types";
import { joinByCode, respondToRoomInvite } from "./actions";
import { ROOM_TYPE_LABEL } from "./labels";
export function InviteRow({ invite }: { invite: RoomInvite }) {
  const [pending, begin] = useTransition(); const router = useRouter();
  const answer = (yes: boolean) => begin(async () => { const r = await respondToRoomInvite(invite.id, yes); if (!r.ok) toast.error(r.error); else if (yes) router.push(`/app/study-rooms/${invite.id}`); });
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0"><p className="font-medium break-words">{invite.name}</p><p className="text-sm text-muted">{invite.invited_by?.display_name ?? "Someone"} invited you · {ROOM_TYPE_LABEL[invite.room_type]} · {invite.members.length} of {invite.max_participants} seats taken</p></div>
      <div className="flex gap-2"><Button size="sm" disabled={pending} onClick={() => answer(true)}>Join</Button><Button size="sm" variant="ghost" disabled={pending} onClick={() => answer(false)}>Decline</Button></div>
    </li>
  );
}
export function JoinButton({ code }: { code: string }) {
  const [pending, begin] = useTransition(); const router = useRouter();
  return <Button size="lg" disabled={pending} onClick={() => begin(async () => { const r = await joinByCode(code); if (r.ok) router.replace(`/app/study-rooms/${r.data}`); else toast.error(r.error); })}>{pending ? "Joining…" : "Join room"}</Button>;
}
