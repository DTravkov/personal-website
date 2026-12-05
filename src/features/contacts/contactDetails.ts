export const contactEmail = "dema103103@gmail.com";

export type SocialId = "github" | "telegram" | "linkedin";

export type SocialProfile = {
  id: SocialId;
  name: string;
  /** Address shown under the name. */
  handle: string;
  href: string;
};

export const socialProfiles: ReadonlyArray<SocialProfile> = [
  {
    id: "github",
    name: "GitHub",
    handle: "github.com/DTravkov",
    href: "https://github.com/DTravkov",
  },
  {
    id: "telegram",
    name: "Telegram",
    handle: "t.me/animustikonline",
    href: "https://t.me/animustikonline",
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    handle: "linkedin.com/in/dtravkov",
    href: "https://www.linkedin.com/in/dtravkov/",
  },
];
