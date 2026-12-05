import { expect, test } from "@playwright/test";
import { contactEmail } from "../../src/features/contacts/contactDetails";
import { dictionaries } from "./helpers";

const { contacts } = dictionaries.en;

test.describe("5. Forms and form-like controls", () => {
  test("Copy email copies the address and announces it @cross", async ({
    page,
    context,
    browserName,
  }) => {
    if (browserName === "chromium") {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    }
    await page.goto("/");
    await page.locator("#contacts").scrollIntoViewIfNeeded();

    const status = page.locator("#contacts").getByRole("status");
    await page.getByRole("button", { name: contacts.copy }).click();
    await expect(status).toHaveText(contacts.copied);

    if (browserName === "chromium") {
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        contactEmail,
      );
    }
    await expect(status).toHaveText("", { timeout: 6000 });
  });

  test("the site has no form to fill in", async ({ page }) => {
    for (const path of ["/", "/privacy"]) {
      await page.goto(path);
      await expect(page.locator("form, input, textarea, select")).toHaveCount(
        0,
      );
    }
  });

  test("Skills folders toggle the highlighted row", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const skills = dictionaries.en.skills;
    const folder = page.getByRole("button", { name: "languages/" });
    await folder.scrollIntoViewIfNeeded();

    await folder.click();
    await expect(folder).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "focus/" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(
      page.getByText(skills.categories[1].name).first(),
    ).toBeVisible();
  });
});
