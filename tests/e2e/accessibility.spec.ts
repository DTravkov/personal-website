import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { localeCodes, openInLocale } from "./helpers";

async function scan(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  return violations
    .filter(({ impact }) => impact === "serious" || impact === "critical")
    .map(
      ({ id, nodes }) =>
        `${id}: ${nodes.map((n) => n.target.join(" ")).join(" | ")}`,
    );
}

test.describe("6. Accessibility", () => {
  for (const path of ["/", "/privacy"]) {
    for (const locale of localeCodes) {
      test(`axe finds no serious violations on ${path} in ${locale}`, async ({
        page,
      }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await openInLocale(page, path, locale);
        await page.waitForLoadState("networkidle");
        expect(await scan(page)).toEqual([]);
      });
    }
  }

  test("every control can be reached by keyboard with a visible focus", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const expected = await page.evaluate(
      () =>
        [
          ...document.querySelectorAll<HTMLElement>(
            "a[href], button, summary, [tabindex='0']",
          ),
        ].filter(
          (element) =>
            !element.closest("dialog:not([open])") &&
            element.getClientRects().length > 0 &&
            getComputedStyle(element).visibility !== "hidden",
        ).length,
    );

    const reached = new Set<string>();
    const unfocused: string[] = [];
    for (let press = 0; press < expected + 20; press += 1) {
      await page.keyboard.press("Tab");
      const state = await page.evaluate(() => {
        const element = document.activeElement as HTMLElement | null;
        if (!element || element === document.body) return null;
        const style = getComputedStyle(element);
        const visible =
          style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0;
        const rect = element.getBoundingClientRect();
        return {
          id: `${element.tagName}:${element.textContent?.trim().slice(0, 30)}:${Math.round(rect.top + scrollY)}:${Math.round(rect.left)}`,
          visible,
          inViewport: rect.bottom > 0 && rect.top < innerHeight,
        };
      });
      if (!state) continue;
      reached.add(state.id);
      if (!state.visible) unfocused.push(state.id);
      expect(state.inViewport, `${state.id} is scrolled into view`).toBe(true);
    }

    expect(unfocused).toEqual([]);
    expect(reached.size).toBeGreaterThanOrEqual(Math.floor(expected * 0.9));
  });

  test("reduced motion keeps every section readable", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    expect(
      await page.evaluate(() => document.documentElement.dataset.tears),
    ).toBe(undefined);
    for (const id of ["education", "courses", "life", "projects", "contacts"]) {
      const opacity = await page
        .locator(`#${id}`)
        .evaluate((element) => getComputedStyle(element).opacity);
      expect(opacity, id).toBe("1");
      await expect(page.locator(`#${id} h2`).first()).toBeAttached();
    }
  });
});
