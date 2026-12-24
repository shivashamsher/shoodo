"use client";
import { useSyncExternalStore } from "react";
import { ButtonLink } from "@/components/ui/button";

// Only decides which label to show, so the landing page itself can stay static.
// Nothing is unlocked by it: /app checks the session on the server, and an expired
// session simply leads to the sign-in page.
const never = () => () => {};
const hasSession = () => /(?:^|; )sb-[^=;]+-auth-token(?:\.\d+)?=/.test(document.cookie);
const useSignedIn = () => useSyncExternalStore(never, hasSession, () => false);

export function HeaderLinks() {
  if (useSignedIn()) return <ButtonLink href="/app/today" size="sm">Open SHOODO</ButtonLink>;
  return (
    <>
      <ButtonLink href="/login" size="sm" variant="ghost" className="text-ink">Sign in</ButtonLink>
      <ButtonLink href="/signup" size="sm">Create account</ButtonLink>
    </>
  );
}

export function StartLink({ className }: { className?: string }) {
  const signedIn = useSignedIn();
  return <ButtonLink href={signedIn ? "/app/today" : "/signup"} size="lg" className={className}>{signedIn ? "Open SHOODO" : "Create account"}</ButtonLink>;
}
