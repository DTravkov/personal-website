import { expect, test } from "@playwright/test";
import { dictionaries, localeStorageKey, trackErrors } from "./helpers";

test.describe("8. Error handling", () => {
  test("without WebGL the page still works", async ({ page }) => {
    const errors = trackErrors(page);
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        type: string,
        ...rest: unknown[]
      ) {
        if (
          type === "webgl" ||
          type === "webgl2" ||
          type === "experimental-webgl"
        ) {
          return null;
        }
        return (original as (...args: unknown[]) => unknown).call(
          this,
          type,
          ...rest,
        );
      } as typeof original;
    });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: dictionaries.en.about.hero.name,
      }),
    ).toBeVisible();
    await expect(page.locator("#education h2")).toBeAttached();
    expect(errors).toEqual([]);
  });

  test("an invalid saved language falls back to English", async ({ page }) => {
    await page.addInitScript(
      (key) => window.localStorage.setItem(key, "xx"),
      localeStorageKey,
    );
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator('header button[lang="en"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("an unknown anchor leaves the page usable", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/#does-not-exist");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("an unknown address shows the not-found page", async ({ page }) => {
    const response = await page.goto("/no-such-page");
    expect(response?.status()).toBe(404);
    await expect(page.locator("body")).toContainText("404");
  });

  test("a refused clipboard does not claim the email was copied", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: () => Promise.reject(new Error("denied")) },
        configurable: true,
      });
    });
    await page.goto("/");
    await page.locator("#contacts").scrollIntoViewIfNeeded();
    await page
      .getByRole("button", { name: dictionaries.en.contacts.copy })
      .click();
    await expect(page.locator("#contacts").getByRole("status")).toHaveText("");
  });
});
