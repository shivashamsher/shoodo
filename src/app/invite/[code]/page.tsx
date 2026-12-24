import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { EmptyState } from "@/components/ui/states";
import { JoinButton } from "@/features/rooms/invites";
import { ROOM_TYPE_LABEL } from "@/features/rooms/labels";
import { requireMe, rpc } from "@/lib/data";
import type { RoomType } from "@/lib/types";
export const metadata: Metadata = { title: "Join a room", robots: { index: false } };
type Preview = { name: string; room_type: RoomType; owner: string | null; members: number; max: number };
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const [{ code }] = await Promise.all([params, requireMe()]);
  const room = /^[0-9a-f]{32}$/.test(code) ? await rpc<Preview | null>("preview_invite", { p_code: code }) : null;
  return (
    <div className="flex min-h-dvh flex-col px-5"><header className="py-6 md:px-5"><Logo /></header>
      <main className="mx-auto w-full max-w-md pt-[12vh] pb-16">{room ? <>
        <p className="text-muted">{room.owner ?? "Someone"} invited you to focus together in</p><h1 className="mt-1 text-3xl font-semibold break-words">{room.name}</h1>
        <p className="mt-2 mb-7 text-muted">{ROOM_TYPE_LABEL[room.room_type]} room · {room.members} of {room.max} seats taken</p><JoinButton code={code} />
      </> : <EmptyState title="This link isn’t active" body="The room may have closed, or its owner turned off joining by link. Ask them for a new one." action={<ButtonLink href="/app/study-rooms">Go to Study Rooms</ButtonLink>} />}</main>
    </div>
  );
}
