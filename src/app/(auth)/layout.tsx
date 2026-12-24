import Link from "next/link";
import { Logo, Mark } from "@/components/ui/logo";
import { TAGLINE } from "@/features/landing/site";
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-5"><header className="py-6 md:px-5"><Link href="/" aria-label="SHOODO home" className="inline-block"><Logo className="h-11" /></Link></header><main className="mx-auto w-full max-w-sm pt-[8vh] pb-16">{children}</main></div>
      <div data-theme="dark" className="relative hidden place-content-center justify-items-center gap-10 overflow-clip bg-surface p-12 text-center text-ink lg:grid">
        <Mark motion="intro" className="mx-auto w-[min(24rem,60%)]" />
        <p className="font-display text-5xl leading-none font-semibold">{TAGLINE}</p>
      </div>
    </div>
  );
}
