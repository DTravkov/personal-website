export const locales = ["en", "ru", "kk"] as const;

export type Locale = (typeof locales)[number];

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
};
