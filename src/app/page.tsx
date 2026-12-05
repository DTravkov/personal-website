import { AboutSection } from "@/features/about/AboutSection";
import { CoursesSection } from "@/features/courses/CoursesSection";
import { EducationSection } from "@/features/education/EducationSection";
import { SiteHeader } from "@/features/navigation/SiteHeader";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1}>
        <AboutSection />
        <EducationSection />
        <CoursesSection />
      </main>
    </>
  );
}
