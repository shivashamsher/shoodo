import { Check, CloudRain, Flame, Plus } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Logo, Mark } from "@/components/ui/logo";
import { ProgressBar, ProgressRing } from "@/components/ui/progress";
import { cn, plural } from "@/lib/utils";
import { HeaderLinks, StartLink } from "./account-links";
import { Beyond } from "./beyond";
import { DayDemo } from "./day-demo";
import { RoomClock } from "./room-clock";
import { PITCH, TAGLINE } from "./site";

// Product illustrations are real components with sample content. Each is exposed to assistive
// technology as one described image, because nothing inside it can be operated.
const gutter = "px-5 md:px-10 lg:px-16";
const section = "py-20 md:py-32";
const h2 = "text-4xl leading-[1.02] font-display font-semibold tracking-[-0.02em] md:text-6xl";
const lead = "max-w-[46ch] text-lg text-muted";
const someone = (display_name: string) => ({ display_name, avatar_url: null });

export function Header() {
  return (
    <header className={cn("flex h-18 items-center justify-between gap-4", gutter)}>
      <Link href="/" aria-label="SHOODO home"><Logo motion="intro" className="h-10 md:h-12" /></Link>
      <nav aria-label="Main" className="flex items-center gap-1">
        <ul className="mr-3 hidden items-center text-[15px] text-muted lg:flex">
          {[["#how", "How it works"], ["#streak", "Streaks"], ["#friends", "Friends"], ["#rooms", "Study rooms"]].map(([href, label]) => (
            <li key={href}><a href={href} className="rounded-md px-3 py-2 transition-colors duration-150 hover:text-ink">{label}</a></li>
          ))}
        </ul>
        <HeaderLinks />
      </nav>
    </header>
  );
}

export function Hero() {
  return (
    <div className="pt-8 md:pt-14">
      <div className={gutter}><h1 className="max-w-[72%] text-[clamp(3rem,9.2vw,9.5rem)] leading-[0.92] max-md:max-w-none font-display font-semibold tracking-[-0.02em]">{TAGLINE}</h1></div>
      <div className={cn("mt-5 mb-10 md:mt-7 md:mb-14 md:max-w-[72%]", gutter)}>
        <p className="text-lg text-muted md:text-2xl">{PITCH}</p>
        <StartLink className="mt-7" />
      </div>
      <DayDemo />
    </div>
  );
}

const STEPS = [
  { when: "Morning", title: "Plan", body: "Write down what today needs. Give each task a priority and a category." },
  { when: "Daytime", title: "Focus", body: "Pick one task and start a timer, on your own or in a room with friends." },
  { when: "Evening", title: "Check in", body: "See how your friends' days are going. They can see yours." },
  { when: "Before midnight", title: "Cross your line", body: "Finish 75% of the list and the day counts toward your streak." },
];
export function HowItWorks() {
  return (
    <section id="how" aria-labelledby="how-title" className="relative scroll-mt-6">
      <Beyond className="max-md:hidden" />
      <div className="relative pt-20 pb-20 md:pt-32 md:pb-28">
        <h2 id="how-title" className={cn(h2, gutter, "md:max-w-[75%]")}>One day, start to finish</h2>
        <ol className="mt-10 grid gap-9 max-md:px-5 md:mt-16 md:grid-cols-4 md:gap-0">
          {STEPS.map((s, i) => (
            <li key={s.title} className={cn("reveal md:pr-8", i === 0 ? "md:pl-10 lg:pl-16" : "md:pl-6 lg:pl-8")}>
              <p className={cn("inline-block rounded-full px-3 py-1 text-sm font-bold", i === 3 ? "bg-flame text-on-flame" : "bg-lilac-soft text-lilac-ink")}>{s.when}</p>
              <h3 className="mt-3 text-2xl font-display font-semibold tracking-[-0.02em] md:text-3xl">{s.title}</h3>
              <p className="mt-2 max-w-[34ch] text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const TODAY = [
  { title: "Outline thesis introduction", tag: "Study", high: true, done: true },
  { title: "Send invoice for March", tag: "Work", high: true, done: true },
  { title: "Stretch for ten minutes", tag: "Fitness", done: true },
  { title: "Revise lecture notes", tag: "Study", high: true },
  { title: "Call the dentist", tag: "Personal" },
];
export function DailyPlan() {
  return (
    <section aria-labelledby="daily-title" className={cn("border-t", section, gutter)}>
      <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-20">
        <div>
          <h2 id="daily-title" className={h2}>Open it and know what&apos;s next</h2>
          <p className={cn(lead, "mt-5")}>Today shows what&apos;s due, how much is done, and exactly how many tasks are left to secure your streak.</p>
          <p className={cn(lead, "mt-4")}>Anything you didn&apos;t get to yesterday stays in view until you move it to today.</p>
        </div>
        <figure>
          <div role="img" aria-label="The Today page for a sample day: three of five tasks done, 60 percent, one more task to secure the streak." className="reveal rounded-lg border bg-surface p-5 shadow-[0_24px_60px_-30px_rgb(61_29_11/.35)] md:p-8">
            <div className="flex items-end justify-between gap-6">
              <div><p className="text-sm text-muted">Thursday, March 12</p><p className="text-xl font-semibold">Good afternoon, Riya</p></div>
              <p className="num text-5xl leading-none font-display font-semibold tracking-[-0.02em]">60%</p>
            </div>
            <ProgressBar pct={60} threshold={75} flag label="Sample day" size="lg" className="mt-14" />
            <p className="mt-3 font-medium">1 more task to secure your streak</p>
            <div className="mt-6 flex items-center justify-between gap-3 rounded-md bg-sunken py-2 pr-2 pl-3.5">
              <span className="min-w-0"><span className="block text-sm text-muted">Overdue from yesterday</span>Return library books</span>
              <span className="shrink-0 rounded-md border bg-surface px-3 py-1.5 text-sm font-medium">Move to today</span>
            </div>
            <div className="mt-3">
              {TODAY.map((t) => (
                <div key={t.title} className="flex min-h-12 items-center gap-3 border-b">
                  <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2 border-line-strong", t.done && "border-ink bg-flame text-on-flame")}>{t.done && <Check className="size-3" strokeWidth={3.5} />}</span>
                  <span className={cn("min-w-0 truncate", t.done && "text-muted line-through")}>{t.title}</span>
                  <span className="ml-auto flex shrink-0 gap-4 text-sm text-muted">{t.high && !t.done && <span className="font-medium text-ink">High</span>}<span className="w-16 max-sm:hidden">{t.tag}</span></span>
                </div>
              ))}
              <p className="flex min-h-12 items-center gap-3 text-muted"><Plus className="size-5" />Add a task for today</p>
            </div>
          </div>
          <figcaption className="mt-3 text-sm text-muted">Sample day</figcaption>
        </figure>
      </div>
    </section>
  );
}

const EXAMPLES = [
  { done: 6, result: "2 to go" },
  { done: 7, result: "1 to go" },
  { done: 8, result: "Secured" },
  { done: 10, result: "Perfect" },
];
// Four sample weeks, oldest first. null is a day with nothing planned.
const HISTORY = [80, 100, 77, 50, 75, 80, 100, 90, 100, 75, 80, null, null, 100, 83, 75, 100, 90, 80, 100, 75, 100, 80, 75, 90, 100, 80, 100];
const heat = (p: number | null) => (p === null ? "border-2 border-dashed border-line-strong/60" : p >= 100 ? "bg-heat-4" : p >= 75 ? "bg-heat-3" : "bg-heat-2");
export function StreakRule() {
  return (
    <section id="streak" aria-labelledby="streak-title" className={cn("scroll-mt-6 border-t", section)}>
      <div className={cn("grid gap-x-20 gap-y-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end", gutter)}>
        <h2 id="streak-title" className={h2}>A streak you can keep on an imperfect day</h2>
        <p className={lead}>Finish 75% of what you planned and the day counts. If that&apos;s too easy or too hard, move your line anywhere from 70% to 100%.</p>
      </div>
      <ul className="mt-12 grid gap-7 md:mt-16 md:gap-9" aria-label="What different days look like with ten tasks planned">
        {EXAMPLES.map((e) => (
          <li key={e.done}>
            <div className="grid grid-cols-[75%_25%] items-baseline pb-2.5 font-medium md:text-xl">
              <span className="num pl-5 md:pl-10 lg:pl-16">{e.done} of 10 tasks</span>
              <span className={cn("pl-3 md:pl-6 lg:pl-8", e.done >= 8 && "text-ember")}>{e.result}</span>
            </div>
            <ProgressBar pct={e.done * 10} threshold={75} label={`${e.done} of 10 tasks`} className="wipe [&>div]:h-4 [&>div]:rounded-none [&>div>div]:rounded-none" />
          </li>
        ))}
      </ul>
      <div className={cn("mt-20 md:mt-28", gutter)}>
        <figure>
          <div role="img" aria-label="Four sample weeks. One missed day restarts the streak. Two days with nothing planned leave it waiting. It now stands at 22 days." className="grid grid-cols-7 gap-1.5 md:grid-cols-[repeat(28,minmax(0,1fr))]">
            {HISTORY.map((p, i) => <span key={i} className={cn("reveal aspect-square rounded-sm", heat(p))} />)}
          </div>
          <figcaption className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
            {([[50, "Missed"], [80, "Secured"], [100, "Perfect"], [null, "Nothing planned"]] as const).map(([p, label]) => <span key={label} className="flex items-center gap-2"><span className={cn("size-3.5 rounded-[4px]", heat(p))} />{label}</span>)}
            <span className="md:ml-auto">Four sample weeks, now a 22-day streak</span>
          </figcaption>
        </figure>
        <dl className="mt-12 grid gap-x-12 gap-y-7 md:grid-cols-3">
          {[
            ["Days off are allowed", "Plan nothing and your streak waits for you. It ends only after three empty days in a row."],
            ["Midnight is yours", "Days follow your timezone. Until midnight you can still catch up."],
            ["History stays honest", "Once a day is over it's locked. Nobody can tidy it up later, including you."],
          ].map(([t, d]) => <div key={t}><dt className="text-lg font-semibold">{t}</dt><dd className="mt-1 max-w-[38ch] text-muted">{d}</dd></div>)}
        </dl>
      </div>
    </section>
  );
}

const FRIENDS = [
  { name: "Alex Moreno", pct: 100, streak: 41, note: "Perfect day" },
  { name: "Riya Shah", pct: 80, streak: 22, note: "Focusing on thesis introduction" },
  { name: "Noor Aziz", pct: 75, streak: 13, note: "On a break" },
  { name: "Arjun Rao", pct: 60, streak: 9, note: "1 more task to go" },
  { name: "Sam Okafor", pct: 25, streak: 3, note: "Focusing" },
];
export function Friends() {
  return (
    <section id="friends" aria-labelledby="friends-title" className={cn("scroll-mt-6 bg-lilac-soft", section, gutter)}>
      <h2 id="friends-title" className={cn(h2, "max-w-[16ch]")}>It&apos;s harder to skip when a friend can see</h2>
      <ul aria-label="Sample friends" className="mt-12 grid gap-5 md:mt-16 md:grid-cols-5 md:gap-6">
        {FRIENDS.map((f) => (
          <li key={f.name} className="reveal flex items-center gap-5 md:flex-col md:items-start">
            <ProgressRing pct={f.pct} threshold={75} size={112} stroke={7} label={`${f.name}, today`}><Avatar person={someone(f.name)} size={78} /></ProgressRing>
            <div>
              <p className="text-lg font-semibold">{f.name.split(" ")[0]}</p>
              <p className="num flex items-center gap-1.5 font-medium"><Flame aria-hidden className={cn("size-4", f.pct >= 75 ? "fill-flame text-ember" : "text-line-strong")} />{plural(f.streak, "day")}</p>
              <p className="mt-1 text-sm text-muted">{f.note}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-muted">Sample friends</p>
      <div className="mt-10 grid gap-x-16 gap-y-6 border-t pt-8 md:grid-cols-2">
        <p className={lead}>Friends you accept see your progress, your streak and what you&apos;re focusing on. A shared leaderboard shows how everyone&apos;s week is going.</p>
        <p className={lead}>You decide how much they see: task titles, just the counts, or nothing. Notes are never shared, and any task can be marked private.</p>
      </div>
    </section>
  );
}

const ROOM = [
  { name: "Riya Shah", state: "focusing", task: "Thesis introduction" },
  { name: "Noor Aziz", state: "focusing", task: "Organic chemistry, unit 3" },
  { name: "Sam Okafor", state: "joined 4 minutes in", task: "Portfolio site" },
];
export function StudyRooms() {
  return (
    // Always dark: rooms are the quiet end of the product, whichever theme the page uses.
    <section id="rooms" aria-labelledby="rooms-title" data-theme="dark" className="border-y bg-surface text-ink">
      <div className={cn("grid gap-x-20 gap-y-5 pt-20 md:pt-32 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end", gutter)}>
        <h2 id="rooms-title" className={h2}>Sit down together, wherever you are</h2>
        <p className={lead}>A room has one timer. Start 25 minutes, and a friend who joins four minutes late sees 21:00, the same as everyone else.</p>
      </div>
      <div role="img" aria-label="A sample study room called Library, with 21 minutes left on the shared timer, three people focusing, and rain playing." className="mt-14 grid pb-20 md:mt-20 md:pb-28 lg:grid-cols-[75%_25%] lg:items-end">
        <div className="px-5 md:px-10 lg:pr-12 lg:pl-16">
          <p className="flex items-center gap-3 text-muted"><span className="font-semibold text-ink">Library</span>Focus session</p>
          <RoomClock className="-ml-[0.04em] text-[clamp(6.2rem,23vw,22rem)] leading-[0.95] font-display font-semibold tracking-[-0.03em]" />
          <ProgressBar pct={16} label="Session" size="sm" className="mt-5 [&>div>div]:bg-flame" />
          <div className="mt-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 text-muted">
            <span className="flex items-center gap-2.5"><CloudRain className="size-5" />Rain, playing for everyone</span>
            <span><span className="font-medium text-ink">Noor</span> tea at the break?</span>
          </div>
        </div>
        <div className="mt-10 grid gap-5 px-5 md:px-10 lg:mt-0 lg:pr-10 lg:pl-8">
          {ROOM.map((p) => (
            <div key={p.name} className="flex items-center gap-3.5">
              <Avatar person={someone(p.name)} size={44} />
              <div className="min-w-0"><p className="truncate font-medium">{p.task}</p><p className="truncate text-sm text-muted">{p.name.split(" ")[0]}, {p.state}</p></div>
            </div>
          ))}
          <p className="text-sm text-muted">Sample room</p>
        </div>
      </div>
    </section>
  );
}

const CHALLENGE = [["Alex Moreno", 5], ["Riya Shah", 5], ["Sam Okafor", 4], ["Arjun Rao", 3]] as const;
export function Challenges() {
  const total = CHALLENGE.reduce((n, [, d]) => n + d, 0);
  return (
    <section aria-labelledby="challenges-title" className={cn(section, gutter)}>
      <div className="grid gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-center lg:gap-20">
        <figure className="max-lg:order-2">
          <div role="img" aria-label={`A sample challenge, seven days straight. On day five, four friends have secured ${total} days between them.`}>
            <div className="flex items-baseline justify-between gap-4 border-b pb-4"><p className="text-2xl font-display font-semibold tracking-[-0.02em]">Seven days straight</p><p className="shrink-0 text-muted">Day 5 of 7</p></div>
            {CHALLENGE.map(([name, days]) => (
              <div key={name} className="grid grid-cols-[2.25rem_4.5rem_1fr_auto] items-center gap-x-4 border-b py-3.5">
                <Avatar person={someone(name)} size={36} /><span className="font-medium">{name.split(" ")[0]}</span>
                <ProgressBar pct={Math.round((days * 100) / 7)} label={name} className="wipe [&>div>div]:bg-flame" />
                <span className="num text-muted">{days}/7</span>
              </div>
            ))}
            <p className="flex items-baseline justify-between pt-4 font-medium">Together<span className="num">{total} of 28 days</span></p>
          </div>
          <figcaption className="mt-3 text-sm text-muted">Sample challenge</figcaption>
        </figure>
        <div>
          <h2 id="challenges-title" className={h2}>Pick a goal and bring people</h2>
          <p className={cn(lead, "mt-5")}>Secure a run of days, finish a number of tasks, or log focus minutes. Start a challenge and any of your friends can join it.</p>
          <p className={cn(lead, "mt-4")}>Progress is counted from everyone&apos;s real days, so there&apos;s nothing to report.</p>
        </div>
      </div>
    </section>
  );
}

export function FinalCall() {
  return (
    <section aria-labelledby="start-title" className="relative bg-flame text-on-flame">
      <Mark className="pointer-events-none absolute right-[4%] text-ink bottom-full hidden w-40 translate-y-[2px] lg:block" />
      <div className="grid gap-8 px-5 py-20 md:px-10 md:py-28 lg:grid-cols-[75%_25%] lg:items-end lg:gap-0 lg:px-0">
        <div className="lg:pr-12 lg:pl-16">
          <h2 id="start-title" className="text-[clamp(3rem,7.6vw,7.5rem)] leading-[0.95] font-display font-semibold tracking-[-0.02em]">Make today day one.</h2>
          <p className="mt-5 text-lg md:text-2xl">Write down what you should do, then finish most of it.</p>
        </div>
        <div className="lg:pl-8"><StartLink className="bg-on-flame text-white hover:bg-on-flame/85 focus-visible:outline-on-flame" /></div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className={cn("flex flex-wrap items-end justify-between gap-x-12 gap-y-8 py-12", gutter)}>
      <div><Logo className="h-12" /><p className="mt-3 text-sm text-muted">{TAGLINE}</p></div>
      <nav aria-label="Footer"><ul className="flex flex-wrap gap-x-6 text-[15px] text-muted [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:transition-colors [&_a]:duration-150 [&_a:hover]:text-ink">
        <li><a href="#how">How it works</a></li><li><a href="#streak">Streaks</a></li><li><a href="#friends">Friends</a></li><li><a href="#rooms">Study rooms</a></li><li><Link href="/login">Sign in</Link></li>
      </ul></nav>
    </footer>
  );
}
