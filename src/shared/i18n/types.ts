export const locales = ["en", "ru", "kk"] as const;

export type Locale = (typeof locales)[number];

export type AboutStepCopy = {
  kicker: string;
  title: string;
  description: string;
};

export type Dictionary = {
  metadata: {
    title: string;
    description: string;
  };
  home: {
    title: string;
    summary: string;
  };
  languageSwitcher: {
    label: string;
    announcement: string;
  };
  languages: Record<Locale, string>;
  nav: {
    skipToContent: string;
    brand: string;
    backToTop: string;
    sectionsLabel: string;
    menuButton: string;
    menuTitle: string;
    closeMenu: string;
    closeMenuLabel: string;
    sections: {
      about: string;
      education: string;
      courses: string;
      life: string;
      projects: string;
      plans: string;
      contacts: string;
    };
  };
  about: {
    hero: {
      name: string;
      role: string;
      location: string;
      studyPrimary: string;
      studySecondary: string;
      emailCta: string;
      scrollHint: string;
      portraitAriaLabel: string;
    };
    heading: string;
    statement: string;
    step1: AboutStepCopy;
    step2: AboutStepCopy;
    step3: AboutStepCopy;
  };
};
