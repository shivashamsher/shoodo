"use client";
import { ArrowLeft, Coffee, Ellipsis, LogOut, MessageSquare, Settings, SmilePlus, UserPlus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Popover } from "radix-ui";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button, ButtonLink, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Menu, MenuItem, MenuSeparator } from "@/components/ui/menu";
import { EmptyState } from "@/components/ui/states";
import { FocusTaskPicker, useFocusTask, type FocusTask } from "@/features/focus/focus-task";
import { PomodoroTimer } from "@/features/focus/pomodoro-timer";
import { SoundBar, useSoundscape } from "@/features/focus/sound/sound-bar";
import { useTimerTitle } from "@/features/focus/use-timer";
import { formatFocus } from "@/lib/dates";
import type { Person, Room, RoomMessage } from "@/lib/types";
import { cn, plural } from "@/lib/utils";
import { Chat } from "./chat";
import { ROOM_TYPE_LABEL } from "./labels";
import { InviteDialog, LeaveDialog, SettingsDialog } from "./room-dialogs";
import { Seats } from "./seats";
import { REACTIONS, useRoom, type LiveRoom } from "./use-room";

const wide = "(min-width: 1024px)";
const useWide = () => useSyncExternalStore((cb) => { const m = matchMedia(wide); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); }, () => matchMedia(wide).matches, () => true);

/** A phone that sleeps drops out of the room and stops earning time, so keep it awake during a session. */
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined, off = false;
    const take = () => { if (!document.hidden) navigator.wakeLock.request("screen").then((l) => { if (off) void l.release(); else lock = l; }, () => {}); };
    take(); document.addEventListener("visibilitychange", take);
    return () => { off = true; document.removeEventListener("visibilitychange", take); void lock?.release(); };
  }, [active]);
}

function ReactionButtons({ live }: { live: LiveRoom }) {
  return <>{REACTIONS.map((e) => <button key={e} type="button" aria-label={`React with ${e}`} onClick={() => live.react(e)} className="grid size-9 place-items-center rounded-md text-lg transition-transform duration-150 hover:bg-hover active:scale-90 max-md:size-11">{e}</button>)}</>;
}

export function RoomView({ initial, messages, me, tasks, savedTask, today }: { initial: Room; messages: RoomMessage[]; me: Person; tasks: FocusTask[]; savedTask: string | null; today: string }) {
  const live = useRoom(initial, messages, me); const { room, timer, phase, connection } = live; const { music, stats } = room; const focus = useFocusTask(me.id, tasks, savedTask, today); const router = useRouter();
  const [dialog, setDialog] = useState<"invite" | "settings" | "leave" | null>(null); const [draft, setDraft] = useState(""); const desktop = useWide();
  const newest = live.messages.at(-1)?.id ?? 0; const [seen, setSeen] = useState(newest);
  // On desktop, chat steps back when a focus session starts and returns for the break.
  const [panel, setPanel] = useState(phase !== "focus"); const [sheet, setSheet] = useState(false); const [was, setWas] = useState(phase);
  if (phase !== was) { setWas(phase); if (phase === "focus" && !draft) { if (panel) setSeen(newest); setPanel(false); } else if (phase === "break") setPanel(true); }
  const open = desktop ? panel : sheet; const unread = open ? 0 : live.messages.filter((m) => m.id > seen && m.user_id !== me.id).length;
  const toggle = (v: boolean) => { setSeen(newest); (desktop ? setPanel : setSheet)(v); };
  useTimerTitle(timer.view, room.name); useWakeLock(phase !== "idle");
  useSoundscape(music.sound_id, music.playing, music.started_at_ms, () => (music.position_ms + (music.started_at_ms ? live.serverNow() - music.started_at_ms : 0)) / 1000);
  const out = () => router.push("/app/study-rooms"); const owner = room.owner_id === me.id; const canInvite = room.visibility !== "private" || owner;
  const close = (v: boolean) => { if (!v) setDialog(null); };

  if (live.gone) return <main className="grid min-h-dvh place-items-center p-6"><EmptyState title="You’re no longer in this room" body="The room was closed, or its owner removed you. Your focus time is safe." action={<ButtonLink href="/app/study-rooms">Back to Study Rooms</ButtonLink>} /></main>;
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="flex h-14 shrink-0 items-center gap-1 px-2 md:px-4">
        <Link href="/app/study-rooms" aria-label="Back to Study Rooms" title="Back to Study Rooms" className="grid size-11 shrink-0 place-items-center rounded-md text-muted hover:bg-hover hover:text-ink"><ArrowLeft aria-hidden className="size-[18px]" /></Link>
        <div className="flex min-w-0 flex-1 items-baseline gap-2"><h1 className="truncate font-semibold">{room.name}</h1><span className="text-sm whitespace-nowrap text-muted max-sm:hidden">{ROOM_TYPE_LABEL[room.room_type]}</span></div>
        <p role="status" className={cn("px-2 text-sm text-muted", connection !== "reconnecting" && "sr-only")}>{connection === "reconnecting" ? "Reconnecting…" : ""}</p>
        {canInvite && <><Button size="sm" variant="secondary" onClick={() => setDialog("invite")} className="max-sm:hidden"><UserPlus aria-hidden />Invite</Button><IconButton label="Invite people" onClick={() => setDialog("invite")} className="sm:hidden"><UserPlus /></IconButton></>}
        <Menu trigger={<IconButton label="Room menu"><Ellipsis /></IconButton>}>
          <MenuItem onSelect={() => live.setAway(!live.away)}><Coffee aria-hidden />{live.away ? "I’m back" : "Step away"}</MenuItem>
          {owner && <MenuItem onSelect={() => setDialog("settings")}><Settings aria-hidden />Room settings</MenuItem>}
          <MenuSeparator /><MenuItem danger onSelect={() => setDialog("leave")}><LogOut aria-hidden />Leave room</MenuItem>
        </Menu>
      </header>
      <div className="flex min-h-0 flex-1">
        <main className="relative flex min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-4 md:px-8">
          <div className="m-auto flex w-full flex-col gap-7 py-4 md:gap-8">
            {room.shared_goal && <p className="mx-auto max-w-xl text-center text-balance text-muted"><span className="font-medium text-ink">{room.room_type === "couple" ? "Our goal" : "Goal"}:</span> {room.shared_goal}</p>}
            <PomodoroTimer timer={timer} task={focus.task} onTaskDone={() => void focus.complete()}><FocusTaskPicker focus={focus} /></PomodoroTimer>
            <Seats live={live} me={me} myTask={focus.task?.title ?? null} />
            {phase !== "focus" && stats.seconds_total > 0 && <p className="num text-center text-sm text-muted">{stats.sessions_today > 0 ? `Today: ${plural(stats.sessions_today, "session")}, ${formatFocus(stats.seconds_today)} together. ` : ""}All time: {formatFocus(stats.seconds_total)}</p>}
          </div>
          <div aria-hidden className="pointer-events-none sticky bottom-0 h-0">{live.reactions.map((r) => <span key={r.key} className="absolute bottom-3 grid animate-float justify-items-center text-3xl" style={{ left: `${15 + r.x * 70}%` }}>{r.emoji}<span className="text-xs text-muted">{r.name}</span></span>)}</div>
        </main>
        {desktop && panel && <aside aria-label="Chat" className="flex w-80 shrink-0 animate-fade flex-col border-l"><div className="flex h-12 items-center justify-between pr-2 pl-4"><h2 className="text-sm font-semibold">Chat</h2><IconButton label="Hide chat" onClick={() => toggle(false)}><X /></IconButton></div><Chat live={live} me={me} draft={draft} setDraft={setDraft} /></aside>}
      </div>
      <footer className="flex shrink-0 items-center justify-between gap-2 border-t px-2 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:px-4">
        <SoundBar shared sound={music.sound_id} playing={music.playing} onChange={(s, p) => void live.setMusic(s, p)} />
        <div role="group" aria-label="Quick reactions" className="hidden items-center lg:flex"><ReactionButtons live={live} /></div>
        <div className="flex items-center gap-1">
          <Popover.Root><Popover.Trigger asChild><IconButton label="React" className="lg:hidden"><SmilePlus /></IconButton></Popover.Trigger><Popover.Portal><Popover.Content side="top" sideOffset={8} collisionPadding={8} aria-label="Quick reactions" className="z-50 flex rounded-md border bg-surface p-1 shadow-lg shadow-black/10"><ReactionButtons live={live} /></Popover.Content></Popover.Portal></Popover.Root>
          <Button variant="ghost" aria-expanded={open} aria-label={unread ? `Chat, ${unread} new` : "Chat"} onClick={() => toggle(!open)} className="px-3"><MessageSquare aria-hidden /><span className="max-sm:hidden">Chat</span>{unread > 0 && <span className={cn("num rounded-full px-1.5 text-xs font-semibold", phase === "focus" ? "bg-sunken text-muted" : "bg-ink text-paper")}>{unread}</span>}</Button>
        </div>
      </footer>
      {!desktop && <Dialog open={sheet} onOpenChange={toggle} title="Chat"><div className="-mx-5 -mb-5 flex h-[60dvh] flex-col"><Chat live={live} me={me} draft={draft} setDraft={setDraft} /></div></Dialog>}
      <InviteDialog live={live} me={me} open={dialog === "invite"} onOpenChange={close} />
      {owner && dialog === "settings" && <SettingsDialog live={live} me={me} open onOpenChange={close} onClosed={out} />}
      <LeaveDialog live={live} me={me} open={dialog === "leave"} onOpenChange={close} onLeft={out} />
    </div>
  );
}
