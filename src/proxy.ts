import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "@/lib/supabase/env";

// Refreshes the session cookie and turns signed-out visitors away early.
// Pages, actions and the database each check authorization themselves.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request }); const { url, key } = supabaseEnv();
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const c of list) request.cookies.set(c.name, c.value);
        response = NextResponse.next({ request });
        for (const c of list) response.cookies.set(c.name, c.value, c.options);
      },
    },
  });
  const { data } = await supabase.auth.getClaims(); const path = request.nextUrl.pathname;
  const go = (to: string) => { const r = NextResponse.redirect(new URL(to, request.url)); for (const c of response.cookies.getAll()) r.cookies.set(c); return r; };
  if (!data && /^\/(app|onboarding|invite|reset-password)(\/|$)/.test(path)) return go(`/login?next=${encodeURIComponent(path)}`);
  if (data && /^\/(login|signup|forgot-password)$/.test(path)) return go("/app/today");
  return response;
}
export const config = { matcher: ["/app/:path*", "/onboarding", "/invite/:path*", "/login", "/signup", "/forgot-password", "/reset-password"] };
