"use client";
import { DropdownMenu as M } from "radix-ui";
import { cn } from "@/lib/utils";
export function Menu({ trigger, children, align = "end" }: { trigger: React.ReactNode; children: React.ReactNode; align?: "start" | "end" }) {
  return <M.Root><M.Trigger asChild>{trigger}</M.Trigger><M.Portal><M.Content align={align} sideOffset={4} collisionPadding={8} className="z-50 min-w-44 rounded-md border bg-surface p-1 shadow-lg shadow-black/10 data-[state=open]:animate-fade">{children}</M.Content></M.Portal></M.Root>;
}
export function MenuItem({ danger, className, ...p }: React.ComponentProps<typeof M.Item> & { danger?: boolean }) {
  return <M.Item className={cn("flex min-h-9 cursor-pointer items-center gap-2.5 rounded-sm px-2.5 text-sm outline-none data-disabled:opacity-50 data-highlighted:bg-hover max-md:min-h-11 [&_svg]:size-4 [&_svg]:text-muted", danger && "text-bad [&_svg]:text-bad", className)} {...p} />;
}
export const MenuSeparator = () => <M.Separator className="my-1 h-px bg-line" />;
