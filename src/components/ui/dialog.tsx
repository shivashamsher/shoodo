"use client";
import { X } from "lucide-react";
import { AlertDialog, Dialog as D } from "radix-ui";
import { Button, IconButton, buttonClass } from "./button";
import { cn } from "@/lib/utils";
const overlay = "fixed inset-0 z-50 bg-black/40 data-[state=open]:animate-fade";
/** Centered on desktop, a bottom sheet on phones. */
const panel = "fixed z-50 flex max-h-[88dvh] flex-col overflow-y-auto bg-surface p-5 outline-none data-[state=open]:animate-rise max-md:inset-x-0 max-md:bottom-0 max-md:rounded-t-lg max-md:pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:top-[12vh] md:left-1/2 md:w-[min(30rem,92vw)] md:-ml-[min(15rem,46vw)] md:rounded-lg md:border md:shadow-xl md:shadow-black/10";
export function Dialog({ open, onOpenChange, title, description, children, className }: { open: boolean; onOpenChange: (v: boolean) => void; title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}><D.Portal><D.Overlay className={overlay} />
      <D.Content className={cn(panel, className)} {...(!description && { "aria-describedby": undefined })}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <div><D.Title className="text-lg font-semibold">{title}</D.Title>{description && <D.Description className="mt-0.5 text-sm text-muted">{description}</D.Description>}</div>
          <D.Close asChild><IconButton label="Close" className="-mt-1.5 -mr-1.5"><X /></IconButton></D.Close>
        </div>
        {children}
      </D.Content></D.Portal></D.Root>
  );
}
export function ConfirmDialog({ open, onOpenChange, title, body, confirm, onConfirm }: { open: boolean; onOpenChange: (v: boolean) => void; title: string; body: string; confirm: string; onConfirm: () => void }) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}><AlertDialog.Portal><AlertDialog.Overlay className={overlay} />
      <AlertDialog.Content className={panel}>
        <AlertDialog.Title className="text-lg font-semibold">{title}</AlertDialog.Title>
        <AlertDialog.Description className="mt-1 text-muted">{body}</AlertDialog.Description>
        <div className="mt-5 flex justify-end gap-2">
          <AlertDialog.Cancel asChild><Button variant="secondary">Cancel</Button></AlertDialog.Cancel>
          <AlertDialog.Action className={buttonClass({ variant: "danger" })} onClick={onConfirm}>{confirm}</AlertDialog.Action>
        </div>
      </AlertDialog.Content></AlertDialog.Portal></AlertDialog.Root>
  );
}
