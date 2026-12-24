import type { Person } from "@/lib/types";
import { cn } from "@/lib/utils";
type P = Pick<Person, "display_name" | "avatar_url">;
/** Profiles store a path in our own storage bucket. `blob:` is a local preview before upload. */
const avatarSrc = (path: string) => (path.startsWith("blob:") ? path : `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${path}`);
export function Avatar({ person, size = 32, className }: { person: P; size?: number; className?: string }) {
  const initials = person.display_name.split(/\s+/).slice(0, 2).map((w) => [...w][0]).join("").toUpperCase();
  const warm = [...person.display_name].reduce((n, c) => n + c.charCodeAt(0), 0) % 2;
  return (
    <span aria-hidden className={cn("inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-bold select-none ring-1 ring-line", warm ? "bg-ember-soft text-ember" : "bg-lilac-soft text-lilac-ink", className)} style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- user uploads are already resized to 256px */}
      {person.avatar_url ? <img src={avatarSrc(person.avatar_url)} alt="" width={size} height={size} className="size-full object-cover" /> : initials}
    </span>
  );
}
export function AvatarGroup({ people, max = 5, size = 28 }: { people: P[]; max?: number; size?: number }) {
  return (
    <span role="img" aria-label={people.map((p) => p.display_name).join(", ")} className="flex items-center">
      {people.slice(0, max).map((p, i) => <Avatar key={i} person={p} size={size} className="ring-2 ring-paper not-first:-ml-2" />)}
      {people.length > max && <span className="ml-1.5 text-sm text-muted">+{people.length - max}</span>}
    </span>
  );
}
