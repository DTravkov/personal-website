import { expect, test } from "@playwright/test";
import {
  chooseLanguage,
  dictionaries,
  localeCodes,
  openInLocale,
} from "./helpers";

test.describe("2. Three-language switching", () => {
  test("starts in English with English marked as selected", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator('header button[lang="en"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page).toHaveTitle(dictionaries.en.metadata.title);
  });

  test("switching language translates the page @cross", async ({ page }) => {
    await page.goto("/");

    for (const locale of localeCodes) {
      await chooseLanguage(page, locale);
      const dictionary = dictionaries[locale];

      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page).toHaveTitle(dictionary.metadata.title);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        dictionary.about.hero.name,
      );
      await expect(
        page
          .getByRole("navigation", { name: dictionary.nav.sectionsLabel })
          .first()
          .getByRole("link", { name: dictionary.nav.sections.education }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", {
          level: 2,
          name: dictionary.projects.heading,
        }),
      ).toBeAttached();
      await expect(
        page.locator(`header button[lang="${locale}"]`),
      ).toHaveAttribute("aria-pressed", "true");
    }
  });

  test("the choice is remembered and applies to the privacy page", async ({
    page,
  }) => {
    await page.goto("/");
    await chooseLanguage(page, "kk");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "kk");

    await openInLocale(page, "/privacy", "kk");
    await expect(page).toHaveTitle(dictionaries.kk.privacy.metadata.title);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      dictionaries.kk.privacy.heading,
    );
    await expect
      .poll(() =>
        page.$$eval('meta[name="description"]', (metas) =>
          metas.map((meta) => meta.getAttribute("content")),
        ),
      )
      .toEqual(
        expect.arrayContaining([dictionaries.kk.privacy.metadata.description]),
      );
    expect(
      await page.$$eval('meta[name="description"]', (metas) =>
        metas.map((meta) => meta.getAttribute("content")),
      ),
    ).not.toContain(dictionaries.en.privacy.metadata.description);
  });
});
