"use client";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { TimezoneSelect } from "@/components/timezone-select";
import { Field, Input, Segmented, Select, Toggle } from "@/components/ui/field";
import { ProgressBar } from "@/components/ui/progress";
import { DEFAULT_THEME, readTheme, subscribeTheme, writeTheme, type Theme } from "@/lib/theme";
import { ROOM_SIZES, ROOM_TYPES, THRESHOLDS, type RoomType, type Settings } from "@/lib/types";
import { useUnsavedGuard } from "@/lib/use-unsaved-guard";
import { updateSettings, type SettingsPatch } from "./actions";
import { Group } from "./group";

const ROOM_LABEL: Record<RoomType, string> = { study: "Study", work: "Work", focus: "Focus", couple: "Couple", friends: "Friends", group_goal: "Group goal" };
type ToggleKey = "share_progress" | "share_focus" | "notify_streak" | "notify_friends" | "notify_challenges" | "notify_rooms";

/** Everything here saves as soon as it changes, and goes back if saving fails. */
export function SettingsForm({ settings, username }: { settings: Settings; username: string }) {
  const [s, setS] = useState(settings); const [saving, setSaving] = useState(0); useUnsavedGuard(saving > 0);
  async function save(patch: SettingsPatch) {
    const before = Object.fromEntries(Object.keys(patch).map((k) => [k, s[k as keyof Settings]]));
    setS((c) => ({ ...c, ...patch }) as Settings);
    setSaving((n) => n + 1);
    const r = await updateSettings(patch).catch(() => ({ ok: false as const, error: "That didn't save. Check your connection and try again." }));
    setSaving((n) => n - 1);
    if (r.ok) toast("Saved", { id: "settings" });
    else { setS((c) => ({ ...c, ...before }) as Settings); toast.error(r.error, { id: "settings" }); }
  }
  const toggle = (key: ToggleKey, label: string, hint?: string) => <Toggle label={label} hint={hint} checked={s[key]} onChange={(v) => save({ [key]: v })} />;
  return (
    <>
      <Group id="appearance" title="Appearance"><ThemePicker /></Group>

      <Group id="streak" title="Streak line" hint="Finish at least this much of a day's tasks and the day counts.">
        <Segmented label="Streak threshold" value={s.streak_threshold} onChange={(v) => save({ streak_threshold: v as (typeof THRESHOLDS)[number] })} options={THRESHOLDS.map((t) => ({ value: t as number, label: `${t}%` }))} />
        <ProgressBar pct={s.streak_threshold} threshold={s.streak_threshold} label={`Streak line at ${s.streak_threshold}%`} size="lg" className="mt-5" />
        <p className="mt-4 text-sm text-muted">Applies from today. Days that have ended keep the line they had.</p>
      </Group>

      <Group id="time" title="Time" hint="Decides when your day starts and ends.">
        <Field label="Timezone" hint="Days that have ended won't change if you switch.">{(a) => <TimezoneSelect {...a} value={s.timezone} onChange={(e) => save({ timezone: e.target.value })} />}</Field>
      </Group>

      <Group id="privacy" title="Privacy" hint="Only accepted friends ever see any of this.">
        <div className="-mt-3 divide-y">
          {toggle("share_progress", "Share my progress", "Your streak, percentages, totals and achievements.")}
          <div className="py-3">
            <p className="font-medium">Today&apos;s tasks</p>
            <p className="mb-2.5 text-sm text-muted">{!s.share_progress ? "Hidden while you're not sharing progress." : s.task_visibility === "titles" ? "Friends see titles, categories and priorities. Never notes, and never tasks you mark private." : "Friends see how many you've done, not what they are."}</p>
            <fieldset disabled={!s.share_progress} className="disabled:opacity-50"><Segmented label="What friends see of today's tasks" value={s.task_visibility === "titles" ? "titles" : "counts"} onChange={(v) => save({ task_visibility: v as "titles" | "counts" })} options={[{ value: "titles", label: "Titles" }, { value: "counts", label: "Totals only" }]} /></fieldset>
          </div>
          {toggle("share_focus", "Share when I'm focusing", "Friends see that you're in a session and the task you picked.")}
        </div>
        <Link href={`/app/friends/${username}`} className="mt-3 inline-block text-sm font-medium underline underline-offset-4">See what friends see</Link>
      </Group>

      <Group id="notifications" title="Notifications" hint="These appear in SHOODO.">
        <div className="-mt-3 divide-y">
          {toggle("notify_streak", "Streaks", "An evening reminder when your streak is at risk, and when a day is secured or perfect.")}
          {toggle("notify_friends", "Friends", "Requests, and friends reaching milestones.")}
          {toggle("notify_challenges", "Challenges", "New challenges, people joining and finishing.")}
          {toggle("notify_rooms", "Study rooms", "Invitations to join a room.")}
        </div>
      </Group>

      <Group id="focus" title="Focus and rooms" hint="Starting points for new timers and rooms.">
        <div className="grid gap-5">
          <div className="grid grid-cols-2 gap-4">
            <Minutes label="Focus" value={s.default_focus_min} max={180} onCommit={(v) => save({ default_focus_min: v })} />
            <Minutes label="Break" value={s.default_break_min} max={60} onCommit={(v) => save({ default_break_min: v })} />
          </div>
          <Field label="Room type">{(a) => <Select {...a} value={s.default_room_type} onChange={(e) => save({ default_room_type: e.target.value as RoomType })}>{ROOM_TYPES.map((t) => <option key={t} value={t}>{ROOM_LABEL[t]}</option>)}</Select>}</Field>
          {s.default_room_type === "couple" ? <p className="text-sm text-muted">Couple rooms are always for two.</p>
            : <div className="grid gap-1.5"><p className="text-sm font-medium">People per room</p><Segmented label="People per room" className="justify-self-start" value={s.default_room_max} onChange={(v) => save({ default_room_max: v as (typeof ROOM_SIZES)[number] })} options={ROOM_SIZES.map((n) => ({ value: n as number, label: String(n) }))} /></div>}
        </div>
      </Group>
    </>
  );
}

function ThemePicker() {
  const theme = useSyncExternalStore<Theme>(subscribeTheme, readTheme, () => DEFAULT_THEME);
  return <Segmented label="Theme" value={theme} onChange={writeTheme} options={[{ value: "dark", label: "Dark brown" }, { value: "light", label: "Light" }, { value: "system", label: "Match device" }]} />;
}

/** Saves on Enter or when leaving the field, so half-typed numbers are never stored. */
function Minutes({ label, value, max, onCommit }: { label: string; value: number; max: number; onCommit: (v: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  function commit() {
    if (draft === null) return;
    const n = Math.round(Number(draft)); setDraft(null);
    const next = draft.trim() === "" || Number.isNaN(n) ? value : Math.min(max, Math.max(1, n));
    if (next !== value) onCommit(next);
  }
  return <Field label={`${label} minutes`} hint={`1 to ${max}`}>{(a) => <Input {...a} type="number" inputMode="numeric" min={1} max={max} value={draft ?? value} onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") commit(); }} />}</Field>;
}
