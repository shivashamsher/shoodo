import type { Metadata } from "next";
import { Button, ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page";
import { signOut } from "@/features/auth/actions";
import { Group } from "@/features/settings/group";
import { ProfileForm } from "@/features/settings/profile-form";
import { SettingsForm } from "@/features/settings/settings-form";
import { requireMe } from "@/lib/data";
import { serverClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };
export default async function SettingsPage() {
  const [{ profile, settings }, db] = await Promise.all([requireMe(), serverClient()]);
  const { data } = await db.auth.getClaims();
  return (
    <>
      <PageHeader title="Settings" />
      <Group id="profile" title="Profile" hint="How friends see you."><ProfileForm profile={profile} /></Group>
      <SettingsForm settings={settings} username={profile.username} />
      <Group id="account" title="Account">
        {data?.claims.email && <p className="mb-4">Signed in as <span className="font-medium break-all">{data.claims.email}</span></p>}
        <div className="flex flex-wrap gap-2"><ButtonLink href="/reset-password" variant="secondary">Change password</ButtonLink><form action={signOut}><Button type="submit" variant="secondary">Sign out</Button></form></div>
      </Group>
    </>
  );
}
