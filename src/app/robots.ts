import type { MetadataRoute } from "next";
import { siteUrl } from "@/features/landing/site";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/app", "/invite", "/onboarding", "/auth", "/reset-password"] },
    sitemap: new URL("/sitemap.xml", siteUrl()).toString(),
  };
}
