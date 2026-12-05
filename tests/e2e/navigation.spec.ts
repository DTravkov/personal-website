import { expect, test } from "@playwright/test";
import { dictionaries } from "./helpers";

const nav = dictionaries.en.nav;
const sectionIds = Object.keys(nav.sections) as Array<
  keyof typeof nav.sections
>;

test.describe("1. Navigation", () => {
  test("header links scroll to their section and mark it current @cross", async ({
    page,
  }) => {
    await page.goto("/");
    const links = page.getByRole("navigation", { name: nav.sectionsLabel });

    for (const id of sectionIds) {
      await links.first().getByRole("link", { name: nav.sections[id] }).click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      await expect(
        links.first().getByRole("link", { name: nav.sections[id] }),
      ).toHaveAttribute("aria-current", "location");
      await expect(page.locator(`#${id}`)).toBeInViewport();
    }
  });

  test("every header link has a section to land on", async ({ page }) => {
    await page.goto("/");
    for (const id of sectionIds) {
      await expect(page.locator(`#${id}`), id).toHaveCount(1);
    }
  });

  test("footer links open the privacy page and lead back home", async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .getByRole("contentinfo")
      .getByRole("link", { name: dictionaries.en.footer.privacy })
      .click();
    await expect(page).toHaveURL(/\/privacy/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: dictionaries.en.privacy.heading,
      }),
    ).toBeVisible();

    await page
      .getByRole("contentinfo")
      .getByRole("link", { name: dictionaries.en.footer.home })
      .click();
    await expect(page).not.toHaveURL(/privacy/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: dictionaries.en.about.hero.name,
      }),
    ).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/privacy/);
  });
});
