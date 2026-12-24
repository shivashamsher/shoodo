"use client";
import { useEffect } from "react";
/** Asks before the tab closes while a change is still on its way to the server. */
export function useUnsavedGuard(saving: boolean) {
  useEffect(() => {
    if (!saving) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [saving]);
}
