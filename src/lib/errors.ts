// Turns backend error codes into something a person can act on. Raw messages never reach the UI.
const COPY: Record<string, string> = {
  not_authenticated: "You've been signed out. Sign in and try again.",
  not_allowed: "You don't have permission to do that.",
  invalid_timezone: "Pick a timezone from the list.",
  task_not_found: "That task no longer exists.",
  user_not_found: "We couldn't find that person.",
  request_not_found: "That request is no longer pending.",
  too_many_requests: "You have a lot of pending requests. Wait for some replies first.",
  room_not_found: "This room isn't available anymore.",
  room_full: "This room is full.",
  too_many_rooms: "You own 20 rooms. Close one to make another.",
  slow_down: "You're sending messages quickly. Wait a few seconds.",
  too_many_challenges: "You have 10 challenges running. Finish one first.",
  challenge_full: "This challenge is full.",
  user_already_exists: "That email already has an account. Sign in instead.",
  invalid_credentials: "That email and password don't match.",
  email_not_confirmed: "Confirm your email first. Check your inbox for the link.",
  weak_password: "Choose a longer password, at least 8 characters.",
  over_email_send_rate_limit: "Too many emails sent. Wait a few minutes and try again.",
  over_request_rate_limit: "Too many attempts. Wait a few minutes and try again.",
  same_password: "Choose a password you haven't used here before.",
};
export function friendlyError(e: unknown): string {
  const { code = "", message = "" } = (e ?? {}) as { code?: string; message?: string };
  if (COPY[code]) return COPY[code];
  if (COPY[message]) return COPY[message];
  if (code === "23505" && message.includes("username")) return "That username is taken.";
  if (code === "23514" || code === "22023") return "Some of that isn't valid. Check it and try again.";
  return "Something went wrong. Try again.";
}
