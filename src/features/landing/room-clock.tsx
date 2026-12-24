"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const START = 21 * 60;

/** Counts down like a real room, but only while on screen and only if motion is welcome. */
export function RoomClock({ className }: { className?: string }) {
  const [left, setLeft] = useState(START);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!ref.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const seen = new IntersectionObserver(([e]) => {
      clearInterval(timer);
      if (e.isIntersecting) timer = setInterval(() => setLeft((s) => (s > 1 ? s - 1 : START)), 1000);
    });
    seen.observe(ref.current);
    return () => { seen.disconnect(); clearInterval(timer); };
  }, []);
  const text = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
  return (
    <span ref={ref} className={cn("inline-flex", className)}>
      {[...text].map((c, i) => <span key={i} className={cn("inline-block text-center", c === ":" ? "w-[0.32em]" : "w-[0.62em]")}>{c}</span>)}
    </span>
  );
}
