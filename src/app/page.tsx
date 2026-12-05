import { AboutSection } from "@/features/about/AboutSection";
import { ContactsSection } from "@/features/contacts/ContactsSection";
import { CoursesSection } from "@/features/courses/CoursesSection";
import { EducationSection } from "@/features/education/EducationSection";
import { SiteFooter } from "@/features/footer/SiteFooter";
import { LifeSection } from "@/features/life/LifeSection";
import { SectionTransitions } from "@/features/transitions/SectionTransitions";
import { SiteHeader } from "@/features/navigation/SiteHeader";
import { PlansSection } from "@/features/plans/PlansSection";
import { ProjectsSection } from "@/features/projects/ProjectsSection";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1}>
        <AboutSection />
        <EducationSection />
        <CoursesSection />
        <LifeSection />
        <ProjectsSection />
        <PlansSection />
        <ContactsSection />
      </main>
      <SiteFooter variant="home" />
      <SectionTransitions />
    </>
  );
}
