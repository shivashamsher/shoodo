import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { openTasks } from "@/features/focus/queries";
import { RoomView } from "@/features/rooms/room-view";
import { requireMe, rpc } from "@/lib/data";
import type { Room, RoomMessage, Today } from "@/lib/types";
export const metadata: Metadata = { title: "Study Room" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const [{ profile, settings }, { id }] = await Promise.all([requireMe(), params]);
  const room = /^[0-9a-f-]{36}$/.test(id) ? await rpc<Room | null>("get_room", { p_room: id }) : null;
  if (!room) return <main className="grid min-h-dvh place-items-center p-6"><EmptyState title="You’re not in this room" body="It may have closed, or you need an invite from someone inside." action={<ButtonLink href="/app/study-rooms">Go to Study Rooms</ButtonLink>} /></main>;
  const [messages, today, tasks] = await Promise.all([rpc<RoomMessage[]>("get_messages", { p_room: id }), rpc<Today>("get_today"), openTasks(profile.id)]);
  return <RoomView key={room.id} initial={room} messages={messages} me={profile} tasks={tasks} savedTask={settings.focus_task_id} today={today.day.date} />;
}
