import type { MetadataRoute } from "next";
import { siteUrl } from "@/features/landing/site";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/signup", "/login"].map((path) => ({ url: new URL(path, siteUrl()).toString() }));
}
