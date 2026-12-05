import { AboutSection } from "@/features/about/AboutSection";
import { KbtuThreeModel } from "@/features/kbtu-three/KbtuThreeModel";
import { SiteHeader } from "@/features/navigation/SiteHeader";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1}>
        <AboutSection />
        <KbtuThreeModel standalone={false} sectionId="education" />
      </main>
    </>
  );
}
