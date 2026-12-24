import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import { Toaster } from "@/components/ui/toaster";
import { DEFAULT_THEME, themeScript } from "@/lib/theme";
import "./globals.css";

// Rounded, to sit comfortably beside the logo.
const body = Nunito({ variable: "--font-body", subsets: ["latin"] });
const brand = Fredoka({ variable: "--font-brand", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "SHOODO: Do what you should do", template: "%s · SHOODO" },
  description: "Plan your day. Focus with friends. Build your streak.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#140903" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme={DEFAULT_THEME} className={`${body.variable} ${brand.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>{children}<Toaster /></body>
    </html>
  );
}
