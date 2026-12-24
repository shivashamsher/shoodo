import { Skeleton } from "@/components/ui/states";
export default function Loading() {
  return <div role="status" aria-label="Loading"><Skeleton className="h-8 w-44" /><Skeleton className="mt-3 h-4 w-64" /><div className="mt-10 grid gap-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div></div>;
}
