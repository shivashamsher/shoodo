import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page";
import { NotificationList } from "@/features/notifications/notification-list";
import { must, requireMe, rpc } from "@/lib/data";
import { serverClient } from "@/lib/supabase/server";
import type { Notification } from "@/lib/types";
export const metadata: Metadata = { title: "Notifications" };

export default async function Page() {
  await requireMe(); const db = await serverClient();
  const [list, achievements] = await Promise.all([rpc<Notification[]>("get_notifications"), db.from("achievements").select("id,name")]);
  const names = Object.fromEntries((must(achievements) as { id: string; name: string }[]).map((a) => [a.id, a.name]));
  return <><PageHeader title="Notifications"><ButtonLink href="/app/settings" variant="ghost" size="sm">Preferences</ButtonLink></PageHeader><NotificationList initial={list} names={names} /></>;
}
