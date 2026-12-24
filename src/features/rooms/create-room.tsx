"use client";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Segmented, Select } from "@/components/ui/field";
import { ROOM_SIZES, ROOM_TYPES, type RoomType, type Visibility } from "@/lib/types";
import { createRoom } from "./actions";
import { ROOM_TYPE_LABEL, VISIBILITY } from "./labels";
export function CreateRoom({ defaults, label = "Create room" }: { defaults: { type: RoomType; max: number }; label?: string }) {
  const [open, setOpen] = useState(false); const [type, setType] = useState(defaults.type); const [max, setMax] = useState(defaults.max); const [visibility, setVisibility] = useState<Visibility>("invite");
  const [error, setError] = useState<string>(); const [pending, begin] = useTransition(); const router = useRouter(); const couple = type === "couple";
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const f = new FormData(e.currentTarget); const s = (k: string) => String(f.get(k) ?? "");
    begin(async () => { const r = await createRoom({ name: s("name"), description: "", goal: s("goal"), type, visibility, max: couple ? 2 : max }); if (r.ok) router.push(`/app/study-rooms/${r.data}`); else setError(r.error); });
  };
  return (
    <>
      <Button onClick={() => setOpen(true)}><Plus aria-hidden />{label}</Button>
      <Dialog open={open} onOpenChange={setOpen} title="Create a room">
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <Field label="Room name" error={error}>{(a) => <Input {...a} name="name" maxLength={60} autoFocus placeholder="Library, Sunday sprint…" />}</Field>
          <Field label="Room type">{(a) => <Select {...a} value={type} onChange={(e) => setType(e.target.value as RoomType)}>{ROOM_TYPES.map((t) => <option key={t} value={t}>{ROOM_TYPE_LABEL[t]}</option>)}</Select>}</Field>
          <Field label="Who can join" hint={VISIBILITY[visibility].hint}>{(a) => <Select {...a} value={visibility} onChange={(e) => setVisibility(e.target.value as Visibility)}>{(Object.keys(VISIBILITY) as Visibility[]).map((v) => <option key={v} value={v}>{VISIBILITY[v].label}</option>)}</Select>}</Field>
          {couple ? <p className="text-sm text-muted">Couple rooms are just for the two of you.</p> : <div className="grid gap-1.5"><p className="text-sm font-medium">Seats</p><Segmented label="Seats" options={ROOM_SIZES.map((n) => ({ value: n, label: String(n) }))} value={max as (typeof ROOM_SIZES)[number]} onChange={setMax} className="justify-self-start" /></div>}
          <Field label="Shared goal (optional)">{(a) => <Input {...a} name="goal" maxLength={140} placeholder="Finish chapter 4 together" />}</Field>
          <Button type="submit" disabled={pending} className="justify-self-end">{pending ? "Creating…" : "Create room"}</Button>
        </form>
      </Dialog>
    </>
  );
}
