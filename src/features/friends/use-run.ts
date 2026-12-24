"use client";
import { useTransition } from "react";
import { toast } from "sonner";
import type { Result } from "@/lib/types";

/** Runs a server action, showing its friendly error if it fails. */
export function useRun() {
  const [pending, start] = useTransition();
  function run<T>(work: () => Promise<Result<T>>, done?: (data: T) => void) {
    start(async () => {
      try {
        const r = await work();
        if (r.ok) done?.(r.data); else toast.error(r.error);
      } catch { toast.error("Couldn't reach SHOODO. Check your connection and try again."); }
    });
  }
  return [run, pending] as const;
}
