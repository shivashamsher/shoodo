"use client";
import { Ban, Ellipsis, UserMinus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { IconButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Menu, MenuItem } from "@/components/ui/menu";
import type { Person } from "@/lib/types";
import { blockUser, removeFriend } from "./actions";
import { useRun } from "./use-run";

export function FriendMenu({ person, leaveTo, className }: { person: Person; leaveTo?: string; className?: string }) {
  const [ask, setAsk] = useState<"remove" | "block" | null>(null); const [run, pending] = useRun(); const router = useRouter();
  const name = person.display_name;
  // Lets the menu finish closing first, so focus returns to its button when the dialog closes.
  const open = (what: "remove" | "block") => setTimeout(() => setAsk(what), 0);
  const finish = (message: string) => () => { toast(message); if (leaveTo) router.push(leaveTo); };
  return (
    <>
      <Menu trigger={<IconButton label={`Options for ${name}`} disabled={pending} className={className}><Ellipsis /></IconButton>}>
        <MenuItem onSelect={() => open("remove")}><UserMinus aria-hidden />Remove friend</MenuItem>
        <MenuItem danger onSelect={() => open("block")}><Ban aria-hidden />Block</MenuItem>
      </Menu>
      <ConfirmDialog open={ask === "remove"} onOpenChange={() => setAsk(null)} title={`Remove ${name}?`} body="You'll stop seeing each other's progress. Either of you can send a new request later." confirm="Remove friend" onConfirm={() => run(() => removeFriend(person.id), finish(`${name} was removed from your friends.`))} />
      <ConfirmDialog open={ask === "block"} onOpenChange={() => setAsk(null)} title={`Block ${name}?`} body="They'll be removed from your friends and won't be able to find you, send you requests or join rooms you own. They won't be told." confirm={`Block ${name}`} onConfirm={() => run(() => blockUser(person.id), finish(`${name} is blocked.`))} />
    </>
  );
}
