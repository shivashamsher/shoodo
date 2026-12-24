import { BottomNav, MobileTop, Sidebar } from "@/components/shell/nav";
import { must, requireMe } from "@/lib/data";
import { serverClient } from "@/lib/supabase/server";
export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const [{ profile }, db] = await Promise.all([requireMe(), serverClient()]);
  const unread = must(await db.from("notifications").select("id").is("read_at", null).limit(10)).length;
  return (
    // Clipped so nothing, such as flying confetti, can widen the page: phones zoom out to fit it.
    <div className="flex overflow-x-clip">
      <a href="#main" className="fixed top-2 left-2 z-50 -translate-y-20 rounded-md bg-ink px-4 py-2 text-paper focus:translate-y-0">Skip to content</a>
      <Sidebar me={profile} unread={unread} />
      <div className="min-w-0 flex-1"><MobileTop unread={unread} />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-5xl px-4 pt-3 pb-28 outline-none md:px-10 md:pt-10 md:pb-16">{children}</main>
      </div>
      <BottomNav />
    </div>
  );
}
