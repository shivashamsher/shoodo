"use client";
import { Check, Flame } from "lucide-react";
import { useState } from "react";
import { Confetti } from "@/components/ui/confetti";
import { Mark } from "@/components/ui/logo";
import { ProgressBar } from "@/components/ui/progress";
import { cn, plural } from "@/lib/utils";
import { Beyond } from "./beyond";

const LINE = 75;
const STREAK = 12;
const TASKS = [
  { id: "problems", title: "Finish problem set 4", tag: "Study" },
  { id: "chapter", title: "Read chapter 7", tag: "Study" },
  { id: "run", title: "Run 5 km", tag: "Fitness" },
  { id: "plants", title: "Water the plants", tag: "Personal" },
];

/**
 * A sample day the visitor can finish. The bar spans the page, so 75% of the bar is also
 * 75% of the layout: tasks live left of the line, the streak lives beyond it. Uses the
 * same rule as the app, where reaching exactly 75% counts.
 */
export function DayDemo() {
  const [done, setDone] = useState<ReadonlySet<string>>(() => new Set(["problems"]));
  const pct = Math.floor((done.size * 100) / TASKS.length);
  const needed = Math.max(0, Math.ceil((LINE * TASKS.length) / 100) - done.size);
  const secured = needed === 0;
  const status = pct === 100 ? "Perfect day." : secured ? "Streak secured." : `${plural(needed, "more task")} to secure your streak`;
  const toggle = (id: string) => setDone((d) => { const next = new Set(d); if (!next.delete(id)) next.add(id); return next; });

  return (
    <section aria-label="Try a sample day" data-secured={secured} className="relative">
      {/* The logo's flag, planted on the line. Its pole stands exactly at 75%. */}
      <div aria-hidden className="pointer-events-none absolute bottom-full left-3/4 z-20 w-[clamp(5.5rem,20vw,19rem)] -translate-x-[22%]">
        {secured && <Confetti className="bottom-1/2 left-1/2" pieces={34} />}
        <div key={String(secured)} className={cn("origin-[22%_100%]", secured && "animate-cheer")}><Mark motion={secured ? "wave" : "intro"} rays={secured} className="w-full" /></div>
      </div>
      <ProgressBar pct={pct} threshold={LINE} label="Sample day" className="z-10 [&>div]:h-3.5 [&>div]:rounded-none [&>div>div]:rounded-none md:[&>div]:h-4" />
      <div className="relative grid grid-cols-[75%_25%]">
        <Beyond />
        <div className="pt-5 pr-4 pl-5 md:pt-8 md:pr-8 md:pl-10 lg:pl-16">
          <div className="flex min-h-24 flex-wrap content-start items-baseline gap-x-4 md:min-h-16">
            <span aria-hidden className="num font-display text-5xl leading-none font-semibold md:text-6xl">{pct}%</span>
            <p role="status" className="font-medium md:text-xl"><span className="sr-only">{pct}% done. </span>{status}</p>
          </div>
          <ul className="mt-2 md:mt-4">
            {TASKS.map((t) => (
              <li key={t.id} className="border-t">
                <label className="group flex min-h-13 cursor-pointer items-center gap-3.5 md:min-h-14 md:text-lg">
                  <span className="relative grid size-6 shrink-0 place-items-center">
                    <input type="checkbox" checked={done.has(t.id)} onChange={() => toggle(t.id)} className="peer absolute inset-0 cursor-pointer appearance-none rounded-full border-2 border-line-strong transition-colors duration-150 group-hover:border-ink checked:border-ink checked:bg-flame" />
                    <Check aria-hidden strokeWidth={3} className="pointer-events-none relative hidden size-3.5 text-on-flame peer-checked:block peer-checked:animate-pop" />
                  </span>
                  <span className={cn("relative transition-colors duration-150", done.has(t.id) && "text-muted")}>
                    {t.title}
                    <span aria-hidden className={cn("absolute top-[55%] left-0 h-px w-full origin-left bg-current transition-transform duration-200 ease-out", done.has(t.id) ? "scale-x-100" : "scale-x-0")} />
                  </span>
                  <span className="ml-auto text-sm text-muted max-sm:sr-only">{t.tag}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className="border-t py-3.5 text-sm text-muted">This is a sample day. Tick a task to try it.</p>
        </div>
        <div className="relative flex min-w-0 flex-col pt-5 pr-2 pl-3 md:pt-8 md:pl-6 lg:pl-8">
          <p className="text-sm font-medium"><span className="max-md:sr-only">Your line: </span>{LINE}%</p>
          <p className="mt-auto pt-6">
            <Flame aria-hidden className={cn("mb-2 size-6 transition-colors duration-300 md:size-8", secured ? "fill-flame text-flame" : "text-line-strong")} />
            <span key={String(secured)} className={cn("num block origin-bottom-left font-display text-6xl leading-[0.85] font-semibold tracking-[-0.02em] md:text-8xl lg:text-9xl", secured ? "animate-pop text-ember" : "text-line-strong")}>{secured ? STREAK + 1 : STREAK}</span>
            <span className="mt-3 block text-sm font-medium md:text-lg">day streak</span>
          </p>
        </div>
      </div>
    </section>
  );
}
