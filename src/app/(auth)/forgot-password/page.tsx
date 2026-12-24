import type { Metadata } from "next";
import { AuthForm } from "@/features/auth/auth-form";
import { safeNext } from "@/lib/safe-next";
export const metadata: Metadata = { title: "Reset password" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return <AuthForm mode="forgot" next={safeNext(next, "")} error={error ? "That link has expired or was already used. Request a new one." : undefined} />;
}
