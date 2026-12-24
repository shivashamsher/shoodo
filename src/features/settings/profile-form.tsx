"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { browserClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";
import { saveAvatar, updateProfile, type ProfileState } from "./actions";

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, submit, pending] = useActionState<ProfileState, FormData>(updateProfile, {});
  useEffect(() => { if (state.savedAt) toast("Profile saved", { id: "settings" }); }, [state.savedAt]);
  const v = state.values;
  return (
    <div className="grid gap-6">
      <AvatarPicker profile={profile} />
      <form action={submit} className="grid gap-4" noValidate>
        <Field label="Name" error={state.fields?.display_name}>{(a) => <Input {...a} name="display_name" autoComplete="name" maxLength={50} defaultValue={v?.display_name ?? profile.display_name} />}</Field>
        <Field label="Username" hint="Changing it also changes how friends find you." error={state.fields?.username}>{(a) => <Input {...a} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20} defaultValue={v?.username ?? profile.username} />}</Field>
        <Field label="Bio" hint="Up to 200 characters. Visible to friends." error={state.fields?.bio}>{(a) => <Textarea {...a} name="bio" rows={3} maxLength={200} defaultValue={v?.bio ?? profile.bio} />}</Field>
        {state.error && <p role="alert" className="rounded-md bg-bad-soft px-3 py-2 text-sm text-bad">{state.error}</p>}
        <Button type="submit" disabled={pending} className="justify-self-start">{pending ? "Saving…" : "Save profile"}</Button>
      </form>
    </div>
  );
}

const SIZE = 256;
/** Crops to a centred square and shrinks it. Re-encoding also drops location data stored in photos. */
async function toAvatar(file: File): Promise<Blob> {
  const image = await createImageBitmap(file); const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIZE, SIZE); image.close();
  // Browsers that cannot write WebP return a PNG here, which the bucket also accepts.
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("encode"))), "image/webp", 0.86));
}

function AvatarPicker({ profile }: { profile: Profile }) {
  const input = useRef<HTMLInputElement>(null); const [busy, setBusy] = useState(false); const path = `${profile.id}/avatar.webp`;
  async function save(hasPhoto: boolean, message: string) { const r = await saveAvatar(hasPhoto); if (r.ok) toast(message, { id: "settings" }); else toast.error(r.error); }
  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const blob = await toAvatar(file).catch(() => null);
      if (!blob) { toast.error("We couldn't read that image. Try a JPG or PNG."); return; }
      const { error } = await browserClient().storage.from("avatars").upload(path, blob, { upsert: true, contentType: blob.type });
      if (error) { toast.error("The photo didn't upload. Try again."); return; }
      await save(true, "Photo updated");
    } catch { toast.error("The photo didn't upload. Check your connection and try again."); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }
  async function remove() {
    setBusy(true);
    try {
      const { error } = await browserClient().storage.from("avatars").remove([path]);
      if (error) toast.error("The photo wasn't removed. Try again."); else await save(false, "Photo removed");
    } catch { toast.error("The photo wasn't removed. Check your connection and try again."); }
    finally { setBusy(false); }
  }
  return (
    <div className="flex items-center gap-4">
      <Avatar person={profile} size={72} />
      <div className="flex flex-wrap gap-2">
        <input ref={input} type="file" accept="image/*" aria-label="Profile photo" className="sr-only" tabIndex={-1} onChange={(e) => upload(e.target.files?.[0])} />
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => input.current?.click()}>{busy ? "One moment…" : profile.avatar_url ? "Change photo" : "Add photo"}</Button>
        {profile.avatar_url && <Button size="sm" variant="ghost" disabled={busy} onClick={remove}>Remove</Button>}
      </div>
    </div>
  );
}
