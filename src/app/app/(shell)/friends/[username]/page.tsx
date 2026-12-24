import { Check, Flame } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { Section, Stats } from "@/components/ui/page";
import { ProgressBar } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/states";
import { AchievementRows } from "@/features/friends/achievement-rows";
import { FriendMenu } from "@/features/friends/friend-menu";
import { FocusLine } from "@/features/friends/person";
import { RefreshOnReturn } from "@/features/friends/refresh-on-return";
import { CATEGORY_LABEL, PRIORITY_LABEL } from "@/features/tasks/labels";
import { requireMe, rpc } from "@/lib/data";
import { formatFocus } from "@/lib/dates";
import type { Day, FriendProfile } from "@/lib/types";
import { cn, plural } from "@/lib/utils";

type Props = { params: Promise<{ username: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { return { title: `@${(await params).username}` }; }

export default async function FriendPage({ params }: Props) {
  const { username } = await params;
  const [{ profile: me }, friend] = await Promise.all([requireMe(), rpc<FriendProfile | null>("get_friend", { p_username: username })]);
  // The same answer whether the person doesn't exist, isn't a friend or has blocked you.
  if (!friend) return <EmptyState title="This profile isn't available" body="You can see someone's profile once you're friends. Check the username, or send them a request." action={<ButtonLink href="/app/friends">Find friends</ButtonLink>} />;
  const mine = friend.id === me.id; const day = friend.today;
  const week: [string, React.ReactNode][] = [["Completion", `${friend.week_pct ?? 0}%`], ["Tasks done", friend.week_tasks ?? 0], ["Focus time", formatFocus(friend.week_focus_seconds ?? 0)], ["Pomodoros", friend.week_pomodoros ?? 0]];
  return (
    <>
      <RefreshOnReturn />
      {mine && <p className="mb-6 rounded-md bg-sunken px-4 py-3 text-sm">This is what your friends see. <Link href="/app/settings#privacy" className="font-medium underline underline-offset-4">Change what you share</Link></p>}
      <header className="flex items-start gap-4 md:gap-5">
        <Avatar person={friend} size={72} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold break-words">{friend.display_name}</h1>
          <p className="text-muted">@{friend.username}</p>
          {friend.focus && <FocusLine focus={friend.focus} className="mt-1.5 font-medium" />}
        </div>
        {!mine && <FriendMenu person={friend} leaveTo="/app/friends" />}
      </header>
      {friend.bio && <p className="mt-4 max-w-prose break-words whitespace-pre-line">{friend.bio}</p>}
      {!day ? <EmptyState title={`${friend.display_name} keeps their progress private`} body="You'll still see when they're focusing, if they choose to share it." /> : (
        <>
          <Stats className="mt-8" items={[
            { label: "Current streak", value: <span className="inline-flex items-center gap-1.5"><Flame aria-hidden className={friend.current ? "size-5 text-flame" : "size-5 text-faint"} />{plural(friend.current ?? 0, "day")}</span> },
            { label: "Best streak", value: plural(friend.best ?? 0, "day") }, { label: "Perfect days", value: friend.perfect_days ?? 0 },
          ]} />
          <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-14">
            <TodayPanel friend={friend} day={day} />
            <div>
              <Section title="Last seven days"><dl className="divide-y border-y">{week.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-muted">{k}</dt><dd className="num font-medium">{v}</dd></div>)}</dl></Section>
              <Section title="Recent achievements">{friend.achievements?.length ? <AchievementRows items={friend.achievements} /> : <p className="text-sm text-muted">None yet.</p>}</Section>
            </div>
          </div>
        </>
      )}
    </>
  );
}

function TodayPanel({ friend, day }: { friend: FriendProfile; day: Day }) {
  const { tasks } = friend; const hidden = tasks ? day.total - tasks.length : 0;
  return (
    <section aria-labelledby="friend-today">
      <h2 id="friend-today" className="text-base font-semibold">Today</h2>
      {day.total === 0 ? <p className="mt-2 text-muted">Nothing planned yet today.{day.focus_seconds > 0 && ` ${formatFocus(day.focus_seconds)} focused.`}</p> : (
        <>
          <div className="mt-2 flex items-baseline justify-between gap-4"><p className="num text-4xl font-semibold">{day.pct}%</p><p className="text-right text-sm text-muted">{day.completed} of {plural(day.total, "task")} done{day.focus_seconds > 0 && ` · ${formatFocus(day.focus_seconds)} focused`}</p></div>
          <ProgressBar pct={day.pct} threshold={day.threshold} label="Today's completion" size="lg" className="mt-3" />
          <p className="mt-3 text-sm text-muted">{day.perfect ? "A perfect day." : day.secured ? "Streak secured for today." : `${plural(day.needed, "more task")} to secure the day.`}</p>
          {tasks === null ? <p className="mt-6 border-t pt-4 text-sm text-muted">{friend.display_name} shares totals, not task titles.</p> : (
            <ul className="mt-6 divide-y border-y" aria-label="Today's tasks">
              {tasks.map((t, i) => (
                <li key={i} className="flex items-start gap-3 py-3">
                  <span aria-hidden className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-[1.5px]", t.completed ? "border-ink bg-flame text-on-flame" : "border-line-strong")}>{t.completed && <Check className="size-3" strokeWidth={3} />}</span>
                  <span className="min-w-0 flex-1"><span className="sr-only">{t.completed ? "Done: " : "To do: "}</span><span className={cn("break-words", t.completed && "text-muted line-through decoration-line-strong")}>{t.title}</span><span className="block text-sm text-muted">{CATEGORY_LABEL[t.category]} · {PRIORITY_LABEL[t.priority]} priority</span></span>
                </li>
              ))}
              {hidden > 0 && <li className="py-3 text-sm text-muted">{plural(hidden, "private task")}</li>}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
