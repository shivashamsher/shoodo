import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/ui/logo";
import { OnboardingForm } from "@/features/auth/onboarding-form";
import { must, requireUserId } from "@/lib/data";
import { safeNext } from "@/lib/safe-next";
import { serverClient } from "@/lib/supabase/server";
export const metadata: Metadata = { title: "Set up" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const id = await requireUserId(); const db = await serverClient(); const next = safeNext((await searchParams).next);
  const p = must(await db.from("profiles").select("display_name,onboarded_at").eq("id", id).single()) as { display_name: string; onboarded_at: string | null };
  if (p.onboarded_at) redirect(next);
  return <div className="min-h-dvh px-5"><header className="py-6 md:px-5"><Logo /></header><main className="mx-auto w-full max-w-md pt-[4vh] pb-16"><OnboardingForm name={p.display_name} next={next} /></main></div>;
}
