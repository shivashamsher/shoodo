import type { Metadata } from "next";
import { Challenges, DailyPlan, FinalCall, Footer, Friends, Header, Hero, HowItWorks, StreakRule, StudyRooms } from "@/features/landing/sections";
import { PITCH, siteUrl } from "@/features/landing/site";

const title = "SHOODO: Do what you should do";
const description = `${PITCH} Finish 75% of your tasks and the day counts.`;
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { absolute: title }, description,
  alternates: { canonical: "/" },
  openGraph: { title, description, url: "/", siteName: "SHOODO", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

export default function LandingPage() {
  return (
    <div className="mx-auto max-w-[120rem] overflow-x-clip">
      <a href="#main" className="fixed top-2 left-2 z-50 -translate-y-20 rounded-md bg-ink px-4 py-2 text-paper focus:translate-y-0">Skip to content</a>
      <Header />
      <main id="main" tabIndex={-1} className="outline-none">
        <div className="group/day"><Hero /><HowItWorks /></div>
        <DailyPlan />
        <StreakRule />
        <Friends />
        <StudyRooms />
        <Challenges />
        <FinalCall />
      </main>
      <Footer />
    </div>
  );
}
