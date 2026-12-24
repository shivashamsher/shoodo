"use client";
import { ErrorState } from "@/components/ui/states";
export default function Error({ reset }: { reset: () => void }) {
  return <main className="grid min-h-dvh place-items-center p-6"><ErrorState onRetry={reset} /></main>;
}
