export const TAGLINE = "Do what you should do.";
export const PITCH = "Plan your day. Focus with friends. Build your streak.";

/** The public address of this deployment, used for social previews, robots.txt and the sitemap. */
export function siteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return vercel ? `https://${vercel}` : "http://localhost:3000";
}
