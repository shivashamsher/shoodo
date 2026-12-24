import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { Leaderboard } from "@/features/friends/leaderboard";
import { RefreshOnReturn } from "@/features/friends/refresh-on-return";
import { requireMe, rpc } from "@/lib/data";
import type { FriendSummary } from "@/lib/types";

export const metadata: Metadata = { title: "Leaderboard" };
export default async function LeaderboardPage() {
  const [{ profile, settings }, people] = await Promise.all([requireMe(), rpc<FriendSummary[]>("get_leaderboard")]);
  return (
    <>
      <RefreshOnReturn />
      <PageHeader title="Leaderboard" description="How you and your friends are doing over the last seven days."><ButtonLink href="/app/friends" variant="secondary">All friends</ButtonLink></PageHeader>
      <Leaderboard people={people} meId={profile.id} />
      {!settings.share_progress && <p className="mt-4 text-sm text-muted">You&apos;re not sharing progress, so friends don&apos;t see you here. <Link href="/app/settings#privacy" className="font-medium text-ink underline underline-offset-4">Change this in settings</Link></p>}
      {people.length < 2
        ? <EmptyState title="Productivity is better together." body="Friends who share their progress will appear here next to you." action={<ButtonLink href="/app/friends">Find friends</ButtonLink>} />
        : <p className="mt-4 text-sm text-muted">Friends who keep their progress private aren&apos;t listed.</p>}
    </>
  );
}
