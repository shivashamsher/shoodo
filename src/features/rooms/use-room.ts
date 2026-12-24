"use client";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { engine } from "@/features/focus/sound/engine";
import { phaseOf } from "@/features/focus/timer";
import { useTimer } from "@/features/focus/use-timer";
import { friendlyError } from "@/lib/errors";
import { browserClient, browserRpc } from "@/lib/supabase/client";
import type { MusicState, Person, Room, RoomMessage, SoundId, TimerState } from "@/lib/types";

export const REACTIONS = ["🔥", "❤️", "💪", "😂", "☕"] as const;
export type Connection = "connecting" | "live" | "reconnecting";
export type Presence = "focusing" | "break" | "away" | "offline";
export type Floating = { key: number; emoji: string; name: string; x: number };
export type Pending = { key: number; message: string };
const PAGE = 50; const AWAY_AFTER_MS = 180_000;
const merge = (a: RoomMessage[], b: RoomMessage[]) => [...new Map([...a, ...b].map((m) => [m.id, m])).values()].sort((x, y) => x.id - y.id);

/**
 * Everything live in one room. `room:<id>` carries what the database announces and members cannot write
 * to it; `live:<id>` carries presence and reactions, which are never stored.
 */
export function useRoom(initial: Room, initialMessages: RoomMessage[], me: Person) {
  const id = initial.id;
  const [room, setRoom] = useState(initial); const [gone, setGone] = useState(false); const [connection, setConnection] = useState<Connection>("connecting");
  const [present, setPresent] = useState<Record<string, boolean>>({}); const [away, setAway] = useState(false);
  const [messages, setMessages] = useState(initialMessages); const [hasMore, setHasMore] = useState(initialMessages.length === PAGE); const [sending, setSending] = useState<Pending[]>([]);
  const [reactions, setReactions] = useState<Floating[]>([]);
  const live = useRef<RealtimeChannel | null>(null); const asked = useRef(0); const soon = useRef<ReturnType<typeof setTimeout>>(undefined); const keys = useRef(0); const lastReaction = useRef(0);

  const timer = useTimer(initial.timer, () => engine.chime());
  const { apply, checkin, serverNow } = timer; const phase = phaseOf(timer.view.timer);

  const refetch = useCallback(async () => {
    const n = ++asked.current;
    try {
      const next = await browserRpc<Room | null>("get_room", { p_room: id });
      if (n !== asked.current) return;
      if (!next) { setGone(true); return; }
      setRoom(next); apply(next.timer);
    } catch { /* Keep what we have. The next event or reconnect asks again. */ }
  }, [id, apply]);

  const refetchSoon = useEffectEvent((ms: number) => { clearTimeout(soon.current); soon.current = setTimeout(() => void refetch(), ms); });
  const finished = timer.view.timer.last_completed_id;
  useEffect(() => { if (finished) refetchSoon(400); }, [finished]); // A finished session changes the room's statistics.

  /** Fetches anything said while we were disconnected. */
  const catchUp = useCallback(async () => {
    try {
      const page = await browserRpc<RoomMessage[]>("get_messages", { p_room: id });
      setMessages((list) => { const gap = page.length === PAGE && list.length > 0 && page[0].id > list[list.length - 1].id; if (gap) setHasMore(true); return gap ? page : merge(list, page); });
    } catch { /* same */ }
  }, [id]);

  const float = (emoji: string, name: string) => {
    const key = ++keys.current; setReactions((r) => [...r.slice(-11), { key, emoji, name, x: Math.random() }]);
    setTimeout(() => setReactions((r) => r.filter((f) => f.key !== key)), 1900);
  };
  const onMessage = useEffectEvent((m: RoomMessage) => {
    setMessages((l) => merge(l, [m]));
    if (m.user_id === me.id) setSending((s) => { const i = s.findIndex((p) => p.message === m.message); return i < 0 ? s : s.toSpliced(i, 1); });
  });
  const onReaction = useEffectEvent((p: { emoji?: string; user_id?: string }) => {
    const who = room.members.find((m) => m.id === p.user_id); if (who && (REACTIONS as readonly string[]).includes(p.emoji ?? "")) float(p.emoji!, who.display_name.split(" ")[0]);
  });
  const announce = useEffectEvent(() => { void live.current?.track({ away }); });

  useEffect(() => {
    if (gone) return;
    const db: SupabaseClient = browserClient(); let stopped = false; const channels: RealtimeChannel[] = []; const ready = { room: false, live: false };
    const status = (which: "room" | "live", s: string) => {
      if (stopped) return;
      ready[which] = s === "SUBSCRIBED"; setConnection(ready.room && ready.live ? "live" : Object.values(ready).some(Boolean) || s === "SUBSCRIBED" ? "connecting" : "reconnecting");
      // Anything may have happened before we were listening, so read the room again every time we connect.
      if (which === "room" && ready.room) { void refetch(); void catchUp(); void checkin(); }
      if (which === "live" && ready.live) announce();
    };
    void (async () => {
      await db.realtime.setAuth(); if (stopped) return;
      const server = db.channel(`room:${id}`, { config: { private: true } });
      server.on("broadcast", { event: "timer" }, ({ payload }) => apply(payload as TimerState))
        .on("broadcast", { event: "music" }, ({ payload }) => setRoom((r) => ({ ...r, music: payload as MusicState })))
        .on("broadcast", { event: "message" }, ({ payload }) => onMessage(payload as RoomMessage))
        .on("broadcast", { event: "room" }, () => refetchSoon(150 + Math.random() * 250))
        .subscribe((s) => status("room", s));
      const people = db.channel(`live:${id}`, { config: { private: true, presence: { key: me.id } } });
      people.on("presence", { event: "sync" }, () => setPresent(Object.fromEntries(Object.entries(people.presenceState<{ away?: boolean }>()).map(([k, metas]) => [k, metas.every((m) => m.away)]))))
        .on("broadcast", { event: "reaction" }, ({ payload }) => onReaction(payload))
        .subscribe((s) => status("live", s));
      channels.push(server, people); live.current = people;
    })();
    return () => { stopped = true; live.current = null; clearTimeout(soon.current); for (const c of channels) void db.removeChannel(c); };
  }, [id, me.id, gone, apply, checkin, refetch, catchUp]);

  // Without a live connection, look now and then so the room never goes stale.
  useEffect(() => { if (connection === "live" || gone) return; const t = setInterval(() => void refetch(), 15_000); return () => clearInterval(t); }, [connection, gone, refetch]);

  useEffect(() => { if (connection === "live") announce(); }, [away, connection]);
  // Leaving the tab during a session usually means working, so it only counts as away outside of focus.
  const stillHidden = useEffectEvent(() => { if (document.hidden && phase !== "focus") setAway(true); });
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const change = () => { clearTimeout(t); if (document.hidden) t = setTimeout(stillHidden, AWAY_AFTER_MS); else setAway(false); };
    document.addEventListener("visibilitychange", change); return () => { clearTimeout(t); document.removeEventListener("visibilitychange", change); };
  }, []);

  const presenceOf = (userId: string): Presence => {
    const isAway = userId === me.id ? away : present[userId];
    return isAway === undefined ? "offline" : isAway ? "away" : phase === "focus" ? "focusing" : "break";
  };
  const send = async (text: string) => {
    const message = text.trim(); const key = ++keys.current; setSending((s) => [...s, { key, message }]);
    try { const mid = await browserRpc<number>("send_message", { p_room: id, p_message: message }); setMessages((l) => (l.some((m) => m.id === mid) ? l : merge(l, [{ id: mid, user_id: me.id, message, created_at: new Date().toISOString() }]))); return true; }
    catch (e) { toast.error(friendlyError(e)); return false; }
    finally { setSending((s) => s.filter((p) => p.key !== key)); }
  };
  const loadOlder = async () => {
    try { const page = await browserRpc<RoomMessage[]>("get_messages", { p_room: id, p_before: messages[0]?.id }); setMessages((l) => merge(page, l)); setHasMore(page.length === PAGE); }
    catch (e) { toast.error(friendlyError(e)); }
  };
  const react = (emoji: string) => {
    const now = Date.now(); if (now - lastReaction.current < 200) return; lastReaction.current = now;
    float(emoji, "You"); void live.current?.send({ type: "broadcast", event: "reaction", payload: { emoji, user_id: me.id } });
  };
  const setMusic = async (sound: SoundId, playing: boolean) => {
    try { const music = await browserRpc<MusicState>("set_room_music", { p_room: id, p_sound: sound, p_playing: playing }); setRoom((r) => ({ ...r, music })); } catch (e) { toast.error(friendlyError(e)); }
  };
  /** Runs a room change, then shows the result. */
  const change = async (fn: string, args: Record<string, unknown>) => { try { await browserRpc(fn, { p_room: id, ...args }); await refetch(); return true; } catch (e) { toast.error(friendlyError(e)); return false; } };
  return { room, gone, connection, timer, phase, presenceOf, away, setAway, messages, hasMore, sending, send, loadOlder, reactions, react, setMusic, change, serverNow };
}
export type LiveRoom = ReturnType<typeof useRoom>;
