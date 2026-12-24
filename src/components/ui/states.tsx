"use client";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Mark } from "./logo";
export function EmptyState({ title, body, action, className }: { title: string; body?: string; action?: React.ReactNode; className?: string }) {
  return <div className={cn("flex flex-col items-start gap-1 py-10", className)}><Mark orange={false} rays={false} className="mb-3 h-14" /><p className="font-display text-xl font-semibold">{title}</p>{body && <p className="max-w-prose text-muted">{body}</p>}{action && <div className="mt-4">{action}</div>}</div>;
}
export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return <div role="alert"><EmptyState title="Something went wrong" body="Your data is safe. This is usually a brief connection problem." action={<Button onClick={onRetry}>Try again</Button>} /></div>;
}
export function Skeleton({ className }: { className?: string }) { return <div aria-hidden className={cn("animate-pulse rounded-md bg-sunken", className)} />; }
