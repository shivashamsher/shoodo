import { Trophy } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader, Section } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { ActivityFeed } from "@/features/friends/activity-feed";
import { FindFriends, FindFriendsButton } from "@/features/friends/find-friends";
import { BlockedList, FriendList, Requests } from "@/features/friends/friend-list";
import { RefreshOnReturn } from "@/features/friends/refresh-on-return";
import { requireMe, rpc } from "@/lib/data";
import type { Activity, FriendsData } from "@/lib/types";

export const metadata: Metadata = { title: "Friends" };
export default async function FriendsPage() {
  const { profile } = await requireMe();
  const [{ friends, incoming, outgoing, blocked }, activity] = await Promise.all([rpc<FriendsData>("get_friends"), rpc<Activity[]>("get_activity")]);
  const showActivity = friends.length > 0 || activity.length > 0;
  return (
    <>
      <RefreshOnReturn />
      <PageHeader title="Friends">{friends.length > 0 && <ButtonLink href="/app/leaderboard" variant="secondary"><Trophy aria-hidden />Leaderboard</ButtonLink>}</PageHeader>
      <div className={showActivity ? "lg:grid lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-14" : "max-w-2xl"}>
        <div>
          <FindFriends username={profile.username} />
          {incoming.length + outgoing.length > 0 && <Section title={incoming.length ? "Friend requests" : "Requests you sent"} className="mt-8 first:mt-8"><Requests incoming={incoming} outgoing={outgoing} /></Section>}
          {friends.length > 0
            ? <Section title="Your friends" className="mt-8"><FriendList friends={friends} /></Section>
            : <EmptyState title="Productivity is better together." body="Add a friend to see each other's streaks and today's progress, and to study in the same room." action={<FindFriendsButton />} />}
          {blocked.length > 0 && <BlockedList people={blocked} />}
        </div>
        {showActivity && <Section title="Milestones" className="mt-12 lg:mt-0"><ActivityFeed initial={activity} meId={profile.id} /></Section>}
      </div>
    </>
  );
}
