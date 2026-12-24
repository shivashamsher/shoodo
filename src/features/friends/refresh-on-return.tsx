"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
/** Friend data is loaded with the page, not streamed. Coming back to the tab after a while refreshes it. */
export function RefreshOnReturn({ afterMs = 30_000 }: { afterMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();
    const check = () => { if (document.visibilityState === "visible" && Date.now() - last > afterMs) { last = Date.now(); router.refresh(); } };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [router, afterMs]);
  return null;
}
