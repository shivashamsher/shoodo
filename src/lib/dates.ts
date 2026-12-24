// Calendar days are plain "YYYY-MM-DD" strings in the user's timezone. The database decides
// what "today" is; these helpers only do calendar arithmetic and formatting.
const utc = (d: string) => new Date(`${d}T00:00:00Z`);
export const addDays = (d: string, n: number) => { const x = utc(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const daysBetween = (a: string, b: string) => Math.round((utc(b).getTime() - utc(a).getTime()) / 86400000);
/** 0 = Monday */
export const weekday = (d: string) => (utc(d).getUTCDay() + 6) % 7;
export const startOfMonth = (d: string) => `${d.slice(0, 7)}-01`;
export const addMonths = (d: string, n: number) => { const x = utc(startOfMonth(d)); x.setUTCMonth(x.getUTCMonth() + n); return x.toISOString().slice(0, 10); };
export const daysInMonth = (d: string) => daysBetween(startOfMonth(d), addMonths(d, 1));
export const formatDay = (d: string, o: Intl.DateTimeFormatOptions = { weekday: "long", month: "long", day: "numeric" }) => new Intl.DateTimeFormat("en-US", { ...o, timeZone: "UTC" }).format(utc(d));
export function relativeDay(d: string, today: string) {
  const n = daysBetween(today, d);
  if (n === 0) return "Today"; if (n === 1) return "Tomorrow"; if (n === -1) return "Yesterday";
  if (n > 1 && n < 7) return formatDay(d, { weekday: "long" });
  return formatDay(d, { month: "short", day: "numeric", ...(d.slice(0, 4) !== today.slice(0, 4) && { year: "numeric" }) });
}
export function formatFocus(seconds: number) {
  const m = Math.floor(seconds / 60); if (m < 60) return `${m}m`;
  return m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`;
}
export function timeAgo(iso: string, now = Date.now()) {
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  if (s < 60) return "now"; if (s < 3600) return `${Math.floor(s / 60)}m ago`; if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(iso));
}
