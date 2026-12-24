import { Award, Bell, CalendarDays, ChartNoAxesColumn, ChevronRight, DoorOpen, Flame, LogOut, Settings, Flag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Button, ButtonLink } from "@/components/ui/button";
import { Section, Stats } from "@/components/ui/page";
import { signOut } from "@/features/auth/actions";
import { AchievementRows } from "@/features/friends/achievement-rows";
import { must, requireMe, rpc } from "@/lib/data";
import { serverClient } from "@/lib/supabase/server";
import type { Today } from "@/lib/types";
import { plural } from "@/lib/utils";

export const metadata: Metadata = { title: "Profile" };
// Phones have five tabs, so everything else in the app is one tap away from here.
const more = [
  { href: "/app/progress", label: "Progress", icon: ChartNoAxesColumn }, { href: "/app/calendar", label: "Calendar", icon: CalendarDays }, { href: "/app/streak", label: "Streak", icon: Flame },
  { href: "/app/study-rooms", label: "Study Rooms", icon: DoorOpen }, { href: "/app/challenges", label: "Challenges", icon: Flag }, { href: "/app/achievements", label: "Achievements", icon: Award },
  { href: "/app/notifications", label: "Notifications", icon: Bell }, { href: "/app/settings", label: "Settings", icon: Settings },
];

export default async function ProfilePage() {
  const [{ profile }, { streak }, db] = await Promise.all([requireMe(), rpc<Today>("get_today"), serverClient()]);
  const [names, earned] = await Promise.all([db.from("achievements").select("id,name"), db.from("user_achievements").select("achievement_id,earned_at").order("earned_at", { ascending: false }).limit(5)]);
  const nameOf = new Map((must(names) as { id: string; name: string }[]).map((n) => [n.id, n.name]));
  const recent = (must(earned) as { achievement_id: string; earned_at: string }[]).map((e) => ({ id: e.achievement_id, name: nameOf.get(e.achievement_id) ?? "Achievement", earned_at: e.earned_at }));
  return (
    <>
      <header className="flex flex-wrap items-start gap-4 md:gap-5">
        <Avatar person={profile} size={72} />
        <div className="min-w-0 flex-1 basis-40"><h1 className="text-2xl font-semibold break-words">{profile.display_name}</h1><p className="text-muted">@{profile.username}</p></div>
        <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1"><ButtonLink href="/app/settings#profile" variant="secondary">Edit profile</ButtonLink><ButtonLink href={`/app/friends/${profile.username}`} variant="secondary">What friends see</ButtonLink></div>
      </header>
      <p className="mt-4 max-w-prose break-words whitespace-pre-line">{profile.bio || <span className="text-muted">No bio yet.</span>}</p>
      <Stats className="mt-8" items={[
        { label: "Current streak", value: <span className="inline-flex items-center gap-1.5"><Flame aria-hidden className={streak.current ? "size-5 text-flame" : "size-5 text-faint"} />{plural(streak.current, "day")}</span> },
        { label: "Best streak", value: plural(streak.best, "day") }, { label: "Perfect days", value: streak.perfect_days },
      ]} />
      <nav aria-label="More" className="mt-10 md:hidden">
        <ul className="divide-y border-y">{more.map(({ href, label, icon: Icon }) => <li key={href}><Link href={href} className="flex h-13 items-center gap-3.5"><Icon aria-hidden className="size-5 text-muted" />{label}<ChevronRight aria-hidden className="ml-auto size-4 text-faint" /></Link></li>)}</ul>
      </nav>
      <Section title="Recent achievements" className="max-w-xl" action={<Link href="/app/achievements" className="text-sm text-muted underline underline-offset-4 hover:text-ink">See all</Link>}>
        {recent.length ? <AchievementRows items={recent} /> : <p className="text-muted">Finish every task you plan for a day to earn your first one.</p>}
      </Section>
      <form action={signOut} className="mt-10"><Button type="submit" variant="secondary" className="max-md:w-full"><LogOut aria-hidden />Sign out</Button></form>
    </>
  );
}
