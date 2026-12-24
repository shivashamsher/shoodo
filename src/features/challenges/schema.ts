import { z } from "zod";
import { formatFocus } from "@/lib/dates";
import type { Challenge } from "@/lib/types";
import { plural } from "@/lib/utils";

export type Kind = Challenge["kind"];
export const KINDS = [{ value: "secured_days", label: "Days secured" }, { value: "tasks", label: "Tasks" }, { value: "focus_minutes", label: "Focus time" }] as const;
export const PRESETS: { name: string; kind: Kind; target: number; days: number }[] = [
  { name: "7-day streak", kind: "secured_days", target: 7, days: 7 },
  { name: "30-day streak", kind: "secured_days", target: 30, days: 30 },
  { name: "100 tasks", kind: "tasks", target: 100, days: 30 },
  { name: "10 hours of focus", kind: "focus_minutes", target: 600, days: 14 },
];
const whole = (empty: string) => z.number({ error: empty }).int("Use a whole number.");
export const challengeSchema = z.object({
  name: z.string().trim().min(1, "Give it a name.").max(60, "Keep the name to 60 characters."),
  kind: z.enum(["secured_days", "tasks", "focus_minutes"]),
  target: whole("Enter a goal.").min(1, "The goal needs to be at least 1.").max(100000, "That goal is too large."),
  days: whole("Enter a number of days.").min(1, "It needs to last at least 1 day.").max(366, "Challenges can last up to 366 days."),
}).refine((c) => c.kind !== "secured_days" || c.target <= c.days, { path: ["target"], error: "You can't secure more days than the challenge lasts." });
export type ChallengeInput = z.infer<typeof challengeSchema>;

export const amount = (kind: Kind, n: number) => (kind === "secured_days" ? plural(n, "day") : kind === "tasks" ? plural(n, "task") : formatFocus(n * 60));
export const progressText = (kind: Kind, done: number, of: number) => `${kind === "focus_minutes" ? formatFocus(done * 60) : done} of ${amount(kind, of)}`;
export function goalText(kind: Kind, target: number, days: number) {
  if (kind === "secured_days") return target === days ? (days === 1 ? "Secure the day" : `Secure all ${days} days`) : `Secure ${target} of ${plural(days, "day")}`;
  return `${kind === "tasks" ? `Finish ${amount(kind, target)}` : `Focus for ${amount(kind, target)}`} in ${plural(days, "day")}`;
}
