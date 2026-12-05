import { defineConfig, devices } from "@playwright/test";

const deployed = process.env.BASE_URL;
const baseURL = deployed ?? "http://localhost:4173";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    viewport: { width: 1440, height: 900 },
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    // Tests tagged @cross also run in the other engines.
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
      grep: /@cross/,
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
      grep: /@cross/,
    },
  ],
  webServer: deployed
    ? undefined
    : {
        command: "node tests/e2e/staticServer.mjs",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
      },
});
