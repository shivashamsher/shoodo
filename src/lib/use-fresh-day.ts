"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
const localDate = (timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
/**
 * Keeps an open page honest: reloads its data when midnight passes in the user's timezone,
 * and when they come back to the tab after a while (they may have used another device).
 * Checking the clock is local; the network is only used when something may have changed.
 */
export function useFreshDay(renderedDate: string, timeZone: string) {
  const router = useRouter(); const asked = useRef(""); const last = useRef(0);
  useEffect(() => {
    last.current = Date.now();
    const refresh = () => { last.current = Date.now(); router.refresh(); };
    const check = () => { const d = localDate(timeZone); if (d > renderedDate && asked.current !== d) { asked.current = d; refresh(); } };
    const back = () => { if (document.visibilityState !== "visible") return; if (Date.now() - last.current > 60_000) refresh(); else check(); };
    const id = setInterval(check, 15_000);
    document.addEventListener("visibilitychange", back);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", back); };
  }, [renderedDate, timeZone, router]);
}
