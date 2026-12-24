import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:8787";
const API_TESTS = "**/api*.spec.ts";
const isCi = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: isCi,
  reporter: "list",
  use: { baseURL },
  projects: [
    // API tests don't depend on the screen, so they run once.
    { name: "api", testMatch: API_TESTS },
    {
      name: "desktop",
      testIgnore: API_TESTS,
      use: { ...devices["Desktop Chrome"] },
    },
    { name: "phone", testIgnore: API_TESTS, use: { ...devices["Pixel 7"] } },
  ],
  // Tests the Workers build, which is what we ship. Run `npm run build` first.
  // It gets its own database with fresh sample data, so yours isn't touched.
  webServer: {
    command: "npm run start:e2e",
    url: `${baseURL}/api/v1/health`,
    reuseExistingServer: !isCi,
    timeout: 120_000,
  },
});
