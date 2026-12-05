import { expect, test, type Page } from "@playwright/test";
import {
  contactEmail,
  socialProfiles,
} from "../../src/features/contacts/contactDetails";
import { projectRepositories } from "../../src/features/projects/projectLinks";

async function hrefs(page: Page, path: string): Promise<string[]> {
  await page.goto(path);
  return page.$$eval("a[href]", (anchors) =>
    anchors.map((anchor) => anchor.getAttribute("href") ?? ""),
  );
}

test.describe("4. Links", () => {
  test("contact, profile and project links are the real addresses", async ({
    page,
  }) => {
    const all = await hrefs(page, "/");

    expect(all).toContain(`mailto:${contactEmail}`);
    for (const profile of socialProfiles) expect(all).toContain(profile.href);
    for (const repository of Object.values(projectRepositories)) {
      expect(all).toContain(repository);
    }
  });

  test("no link is empty, a bare # or a placeholder", async ({ page }) => {
    for (const path of ["/", "/privacy"]) {
      for (const href of await hrefs(page, path)) {
        expect(href, `${path}: ${href}`).not.toBe("");
        expect(href, path).not.toBe("#");
        expect(href, path).not.toMatch(/example\.com|\/username|\[.*\]/i);
      }
    }
  });

  test("in-page links point to sections that exist", async ({ page }) => {
    await page.goto("/");
    const anchors = await page.$$eval('a[href^="#"]', (links) => [
      ...new Set(links.map((link) => link.getAttribute("href")!.slice(1))),
    ]);

    for (const id of anchors) {
      await expect(page.locator(`[id="${id}"]`), id).toHaveCount(1);
    }
  });
});
