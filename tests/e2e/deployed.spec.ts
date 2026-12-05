import { expect, test } from "@playwright/test";
import { dictionaries } from "./helpers";

const deployed = process.env.BASE_URL;

test.describe("9. Deployed-site checks", () => {
  for (const path of ["/", "/privacy"]) {
    test(`${path} loads with every file from the same site and no cookies`, async ({
      page,
      context,
      baseURL,
    }) => {
      const origin = new URL(baseURL!).origin;
      const failed: string[] = [];
      const foreign: string[] = [];

      page.on("response", (response) => {
        const url = response.url();
        if (new URL(url).origin !== origin) foreign.push(url);
        else if (response.status() >= 400)
          failed.push(`${response.status()} ${url}`);
      });

      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.waitForLoadState("networkidle");

      // A direct refresh must work too, not only in-app navigation.
      const reloaded = await page.reload();
      expect(reloaded?.status()).toBe(200);

      expect(failed).toEqual([]);
      expect(foreign).toEqual([]);
      expect(await context.cookies()).toEqual([]);
      expect(await page.title()).toBe(
        path === "/"
          ? dictionaries.en.metadata.title
          : dictionaries.en.privacy.metadata.title,
      );
    });
  }

  test("the live site is served over HTTPS", async ({ baseURL }) => {
    test.skip(!deployed, "Runs only with BASE_URL set to the live address.");
    expect(new URL(baseURL!).protocol).toBe("https:");
  });
});
