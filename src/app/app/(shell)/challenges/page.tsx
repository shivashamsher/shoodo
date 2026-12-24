import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader, Section } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { ChallengeItem } from "@/features/challenges/challenge-item";
import { CreateChallenge } from "@/features/challenges/create-challenge";
import { requireMe, rpc } from "@/lib/data";
import type { Challenge } from "@/lib/types";
export const metadata: Metadata = { title: "Challenges" };

export default async function Page() {
  const [{ profile }, list] = await Promise.all([requireMe(), rpc<Challenge[]>("get_challenges")]);
  const over = (c: Challenge) => c.today > c.ends_on;
  const groups = [
    { title: "Active", list: list.filter((c) => c.joined && !over(c)) },
    { title: "From friends", list: list.filter((c) => !c.joined && !over(c)) },
    { title: "Finished", list: list.filter((c) => c.joined && over(c)) },
  ].filter((g) => g.list.length);
  return (
    <>
      <PageHeader title="Challenges" description="Pick a goal and reach it with friends."><CreateChallenge /></PageHeader>
      {groups.map((g) => <Section key={g.title} title={g.title}>{g.list.map((c) => <ChallengeItem key={c.id} c={c} meId={profile.id} />)}</Section>)}
      {!groups.length && <EmptyState title="Take one on together" body="Start a challenge, like seven secured days in a row. Friends can join, and everyone's progress adds up." action={<ButtonLink href="/app/friends" variant="secondary">Find friends</ButtonLink>} />}
    </>
  );
}
