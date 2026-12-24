import type { MetadataRoute } from "next";
import { PITCH } from "@/features/landing/site";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SHOODO", short_name: "SHOODO", description: PITCH,
    start_url: "/app/today", scope: "/", display: "standalone",
    background_color: "#140903", theme_color: "#140903",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }, { src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }],
  };
}
