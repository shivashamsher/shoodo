import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page";
import { Medal } from "@/features/achievements/medal";
import { perfectRun, standing } from "@/features/achievements/standing";
import { must, requireMe, rpc } from "@/lib/data";
import { addDays } from "@/lib/dates";
import { serverClient } from "@/lib/supabase/server";
import type { Today } from "@/lib/types";
export const metadata: Metadata = { title: "Achievements" };

export default async function Page() {
  const { settings } = await requireMe(); const db = await serverClient();
  // First, because it settles finished days, which is when day-based achievements are awarded.
  const { day, streak } = await rpc<Today>("get_today");
  const [all, mine, tasks, perfect] = await Promise.all([
    db.from("achievements").select("id,name,description,sort").order("sort"), db.from("user_achievements").select("achievement_id,earned_at"),
    db.from("tasks").select("id").eq("completed", true).limit(100), db.from("daily_progress").select("date").eq("is_perfect", true).gte("date", addDays(day.date, -8)).lte("date", day.date),
  ]);
  const earned = new Map((must(mine) as { achievement_id: string; earned_at: string }[]).map((a) => [a.achievement_id, a.earned_at]));
  const list = must(all) as { id: string; name: string; description: string }[];
  const facts = { day, streak, tasks: must(tasks).length, perfect: perfectRun((must(perfect) as { date: string }[]).map((r) => r.date), day.date) };
  const when = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: settings.timezone });
  return (
    <>
      <PageHeader title="Achievements" description={`${list.filter((a) => earned.has(a.id)).length} of ${list.length} earned. Every mark on a medal is one you made.`} />
      <ul className="grid grid-cols-2 gap-x-6 gap-y-12 pt-2 lg:grid-cols-3">
        {list.map((a) => { const on = earned.get(a.id); const s = standing(a.id, facts); return (
          <li key={a.id}>
            <Medal id={a.id} earned={!!on} done={s.done} />
            <h2 className="mt-4 font-semibold">{a.name}</h2>
            <p className="text-muted">{a.description}</p>
            <p className="num mt-1 text-sm font-medium">{on ? <>Earned <time dateTime={on}>{when.format(new Date(on))}</time></> : <span className="text-muted"><span className="sr-only">Locked. </span>{s.note}</span>}</p>
          </li>
        ); })}
      </ul>
    </>
  );
}
