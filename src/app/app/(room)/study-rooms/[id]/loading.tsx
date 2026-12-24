import { Skeleton } from "@/components/ui/states";
export default function Loading() {
  return <div role="status" aria-label="Opening the room" className="flex h-dvh flex-col items-center justify-center gap-6 px-6"><Skeleton className="h-9 w-64" /><Skeleton className="h-40 w-full max-w-xl" /><Skeleton className="h-12 w-40" /></div>;
}
