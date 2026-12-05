export const locales = ["en", "ru", "kk"] as const;

export type Locale = (typeof locales)[number];

export type AboutStepCopy = {
  kicker: string;
  title: string;
  description: string;
};

export type LifeTileCopy = {
  /** Identifier of the ASCII scene drawn in the tile. */
  scene: string;
  label: string;
};

export type LifeGroupCopy = {
  label: string;
  text: string;
  tiles: LifeTileCopy[];
};

export type ProjectCopy = {
  /** Identifier of the ASCII scene drawn on the card cover. */
  scene: string;
  tag: string;
  title: string;
  description: string;
  facts: DictionaryFact[];
};

export type SkillCategoryCopy = {
  name: string;
  items: string[];
};

export type DictionaryFact = {
  term: string;
  description: string;
};

export type CourseCopy = {
  title: string;
  description: string;
};

export type PrivacySectionCopy = {
  title: string;
  paragraphs: string[];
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
  education: {
    heading: string;
    university: {
      tag: string;
      name: string;
      facts: DictionaryFact[];
    };
    school: {
      tag: string;
      name: string;
      note: string;
    };
    now: {
      tag: string;
      title: string;
      note: string;
    };
    sceneStatus: {
      loading: string;
      fallback: string;
      error: string;
    };
  };
  courses: {
    heading: string;
    intro: string;
    yes: string;
    no: string;
    items: CourseCopy[];
  };
  life: {
    heading: string;
    groups: LifeGroupCopy[];
  };
  projects: {
    heading: string;
    githubLabel: string;
    items: ProjectCopy[];
    scenes: {
      lms: {
        title: string;
        menu: string[];
        headings: string[][];
        log: string;
        keys: string;
      };
      board: {
        idea: string;
        me: string;
        friend: string;
        online: string;
      };
    };
  };
  skills: {
    heading: string;
    folderLabel: string;
    allFolders: string;
    /** Template with `{folders}` and `{items}` placeholders. */
    counts: string;
    categories: SkillCategoryCopy[];
  };
  plans: {
    heading: string;
    statement: string;
    detail: string;
    goalLabel: string;
    bandLabel: string;
    live: string;
    /** Company names, shown as goal cards. */
    targets: string[];
  };
  contacts: {
    heading: string;
    tag: string;
    copy: string;
    copied: string;
    write: string;
    linksLabel: string;
  };
  footer: {
    copyright: string;
    privacy: string;
    top: string;
    home: string;
  };
  privacy: {
    metadata: {
      title: string;
      description: string;
    };
    homeLabel: string;
    tag: string;
    heading: string;
    lead: string;
    tocLabel: string;
    /** Nine sections in a fixed order; the third one is followed by the storage table. */
    sections: PrivacySectionCopy[];
    storage: {
      label: string;
      columns: string[];
      rows: Array<{
        name: string;
        where: string;
        purpose: string;
        lifetime: string;
      }>;
      closing: string;
    };
    contact: {
      before: string;
      after: string;
    };
  };
};
