"use client";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useEffect, useEffectEvent, useSyncExternalStore } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { SOUNDS, type SoundId } from "@/lib/types";
import { engine } from "./engine";
export const SOUND_LABEL: Record<SoundId, string> = { lofi: "Lo-fi", rain: "Rain", cafe: "Coffee shop", brown: "Brown noise", fire: "Fireplace", forest: "Forest", ocean: "Ocean" };

/** Plays the given state on this device once sound is allowed. `position` is in seconds. */
export function useSoundscape(sound: SoundId, playing: boolean, startedAt: number | null, position: () => number) {
  const on = useSyncExternalStore(engine.subscribe, engine.isOn, () => false);
  const sync = useEffectEvent(() => { if (playing) engine.play(sound, position()); else engine.stop(); });
  useEffect(() => { if (on) sync(); }, [on, sound, playing, startedAt]);
  useEffect(() => () => engine.stop(), []);
}

export function SoundBar({ sound, playing, onChange, shared }: { sound: SoundId; playing: boolean; onChange: (sound: SoundId, playing: boolean) => void; shared?: boolean }) {
  const on = useSyncExternalStore(engine.subscribe, engine.isOn, () => false);
  const volume = useSyncExternalStore(engine.subscribe, engine.volume, () => 0.6); const muted = useSyncExternalStore(engine.subscribe, engine.muted, () => false);
  const change = (s: SoundId, p: boolean) => { void engine.unlock(); onChange(s, p); };
  const who = shared ? " for everyone" : "";
  return (
    <div role="group" aria-label="Soundscape" className="flex min-w-0 items-center gap-1">
      <IconButton label={`${playing ? "Pause" : "Play"} sound${who}`} onClick={() => change(sound, !playing)}>{playing ? <Pause /> : <Play />}</IconButton>
      <Select aria-label={`Sound${who}`} value={sound} onChange={(e) => change(e.target.value as SoundId, playing)} className="w-36 min-w-0 max-sm:w-32">{SOUNDS.map((s) => <option key={s} value={s}>{SOUND_LABEL[s]}</option>)}</Select>
      {playing && !on ? <Button size="sm" variant="secondary" onClick={() => void engine.unlock()}><Volume2 aria-hidden />Tap to listen</Button> : <>
        <IconButton label={muted ? "Unmute on this device" : "Mute on this device"} onClick={() => engine.setMuted(!muted)}>{muted ? <VolumeX /> : <Volume2 />}</IconButton>
        <input type="range" aria-label="Volume on this device" min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={(e) => engine.setVolume(Number(e.target.value))} className="w-24 accent-ink max-sm:hidden" />
      </>}
    </div>
  );
}
