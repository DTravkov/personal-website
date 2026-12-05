import { expect, test } from "@playwright/test";
import { dictionaries } from "./helpers";

const widths = [320, 390, 768, 1024, 1279, 1280, 1440, 2560];

test.describe("3. Responsive layouts", () => {
  for (const width of widths) {
    test(`no sideways scrolling and the right menu at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);

      const menuButton = page.getByRole("button", {
        name: dictionaries.en.nav.menuButton,
      });
      const headerNav = page
        .locator("header")
        .getByRole("navigation", { name: dictionaries.en.nav.sectionsLabel });
      if (width >= 1280) {
        await expect(headerNav).toBeVisible();
        await expect(menuButton).toBeHidden();
      } else {
        await expect(headerNav).toBeHidden();
        await expect(menuButton).toBeVisible();
      }
    });
  }

  test("the mobile menu opens, lands on a section and closes on Escape", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const menuButton = page.getByRole("button", {
      name: dictionaries.en.nav.menuButton,
    });

    await menuButton.click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    await sheet
      .getByRole("link", { name: dictionaries.en.nav.sections.contacts })
      .click();
    await expect(sheet).toBeHidden();
    await expect(page.locator("#contacts")).toBeInViewport();

    await menuButton.click();
    await expect(sheet).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(menuButton).toBeFocused();
  });
});
