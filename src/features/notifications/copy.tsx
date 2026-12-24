import { Bell, CircleCheckBig, Flame, Medal, type LucideIcon } from "lucide-react";
import type { Notification } from "@/lib/types";
import { plural } from "@/lib/utils";

const B = ({ children }: { children: React.ReactNode }) => <strong className="font-semibold text-ink">{children}</strong>;
/** What a notification says and where it leads. `names` maps achievement ids to their titles. */
export function describe(n: Notification, names: Record<string, string>): { body: React.ReactNode; href: string; Icon: LucideIcon } {
  const who = <B>{n.actor?.display_name ?? "Someone"}</B>; const s = (k: string) => String(n.data[k] ?? ""); const num = (k: string) => Number(n.data[k] ?? 0);
  const friend = n.actor ? `/app/friends/${n.actor.username}` : "/app/friends"; const challenges = "/app/challenges";
  switch (n.kind) {
    case "streak_secured": return { body: <><B>Streak secured.</B> You reached your line for the day.</>, href: "/app/streak", Icon: Flame };
    case "perfect_day": return { body: <><B>Perfect day.</B> You finished {num("total") === 1 ? "the one task" : `all ${num("total")} tasks`} you planned.</>, href: "/app/streak", Icon: CircleCheckBig };
    case "streak_warning": return { body: <><B>{plural(num("needed"), "more task")} to go.</B> {num("current") > 0 ? `Finish by midnight to keep your ${num("current")}-day streak.` : "Finish by midnight to secure today."}</>, href: "/app/today", Icon: Flame };
    case "achievement": return { body: <>You earned <B>{names[s("achievement")] ?? "a new achievement"}</B>.</>, href: "/app/achievements", Icon: Medal };
    case "friend_request": return { body: <>{who} wants to be friends.</>, href: "/app/friends", Icon: Bell };
    case "friend_accepted": return { body: <>{who} accepted your friend request.</>, href: friend, Icon: Bell };
    case "friend_streak": return { body: <>{who} reached a {num("days")}-day streak.</>, href: friend, Icon: Bell };
    case "room_invite": return { body: <>{who} invited you to <B>{s("room")}</B>.</>, href: "/app/study-rooms", Icon: Bell };
    case "challenge_new": return { body: <>{who} started a challenge you can join: <B>{s("challenge")}</B>.</>, href: challenges, Icon: Bell };
    case "challenge_joined": return { body: <>{who} joined your challenge <B>{s("challenge")}</B>.</>, href: challenges, Icon: Bell };
    case "challenge_completed": return { body: <>{who} finished <B>{s("challenge")}</B>.</>, href: challenges, Icon: Bell };
    default: return { body: <>There&apos;s something new for you.</>, href: "/app/today", Icon: Bell };
  }
}
