/** Only ever redirect within this site after sign-in. */
export function safeNext(next: string | null | undefined, fallback = "/app/today") {
  return next && /^\/(app|invite|reset-password)(\/|$)/.test(next) && !next.includes("\\") && !next.includes("..") ? next : fallback;
}
