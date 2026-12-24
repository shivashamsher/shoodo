"use client";
import { Bell, CalendarDays, ChartNoAxesColumn, CircleUser, DoorOpen, Flag, Flame, ListChecks, Settings, Sun, Timer, UsersRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Logo } from "@/components/ui/logo";
import type { Person } from "@/lib/types";
import { cn } from "@/lib/utils";
const main = [
  { href: "/app/today", label: "Today", icon: Sun }, { href: "/app/tasks", label: "Tasks", icon: ListChecks }, { href: "/app/focus", label: "Focus", icon: Timer },
  { href: "/app/progress", label: "Progress", icon: ChartNoAxesColumn }, { href: "/app/calendar", label: "Calendar", icon: CalendarDays }, { href: "/app/streak", label: "Streak", icon: Flame },
];
const social = [{ href: "/app/friends", label: "Friends", icon: UsersRound }, { href: "/app/study-rooms", label: "Study Rooms", icon: DoorOpen }, { href: "/app/challenges", label: "Challenges", icon: Flag }];
const useActive = () => { const p = usePathname(); return (h: string) => p === h || p.startsWith(`${h}/`) || (h === "/app/friends" && p === "/app/leaderboard"); };

export function Sidebar({ me, unread }: { me: Person; unread: number }) {
  const active = useActive();
  const item = ({ href, label, icon: Icon }: (typeof main)[number], extra?: React.ReactNode) => (
    <li key={href}><Link href={href} aria-current={active(href) ? "page" : undefined} className={cn("flex h-9 items-center gap-3 rounded-full px-3 font-medium text-muted transition-colors duration-150 hover:bg-hover hover:text-ink", active(href) && "bg-lilac-soft font-bold text-ink hover:bg-lilac-soft [&_svg]:text-lilac-ink")}><Icon className="size-[18px]" aria-hidden />{label}{extra}</Link></li>
  );
  return (
    <nav aria-label="Main" className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r px-3 py-5 md:flex">
      <Link href="/app/today" aria-label="SHOODO, go to Today" className="mb-7 self-start px-2.5"><Logo /></Link>
      <ul className="grid gap-0.5">{main.map((i) => item(i))}</ul>
      <ul className="mt-5 grid gap-0.5 border-t pt-5">{social.map((i) => item(i))}</ul>
      <ul className="mt-auto grid gap-0.5">
        {item({ href: "/app/notifications", label: "Notifications", icon: Bell }, unread > 0 && <span className="num ml-auto rounded-full bg-flame px-1.5 text-xs font-bold text-on-flame"><span className="sr-only">, unread: </span>{unread > 9 ? "9+" : unread}</span>)}
        {item({ href: "/app/settings", label: "Settings", icon: Settings })}
        <li><Link href="/app/profile" aria-current={active("/app/profile") ? "page" : undefined} className={cn("mt-2 flex items-center gap-2.5 rounded-full px-2 py-1.5 transition-colors duration-150 hover:bg-hover", active("/app/profile") && "bg-lilac-soft")}><Avatar person={me} size={30} /><span className="min-w-0"><span className="block truncate text-sm font-medium">{me.display_name}</span><span className="block truncate text-xs text-muted">@{me.username}</span></span></Link></li>
      </ul>
    </nav>
  );
}
export function MobileTop({ unread }: { unread: number }) {
  return <header className="flex h-14 items-center justify-between px-4 md:hidden"><Link href="/app/today" aria-label="SHOODO, go to Today"><Logo /></Link><Link href="/app/notifications" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} className="relative -mr-2.5 grid size-11 place-items-center rounded-md text-muted"><Bell className="size-5" aria-hidden />{unread > 0 && <span className="absolute top-2.5 right-2.5 size-2 rounded-full bg-flame ring-2 ring-paper" />}</Link></header>;
}
export function BottomNav() {
  const active = useActive(); const items = [main[0], main[1], main[2], social[0], { href: "/app/profile", label: "Profile", icon: CircleUser }];
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t bg-paper pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="grid grid-cols-5">{items.map(({ href, label, icon: Icon }) => <li key={href}><Link href={href} aria-current={active(href) ? "page" : undefined} className={cn("relative flex h-16 flex-col items-center justify-center gap-1 text-xs text-muted", active(href) && "font-bold text-ink")}><span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors duration-150", active(href) && "bg-lilac-soft text-lilac-ink")}><Icon className="size-[22px]" aria-hidden /></span>{label}</Link></li>)}</ul>
    </nav>
  );
}
