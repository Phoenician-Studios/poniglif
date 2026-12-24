import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:8787";
const isCi = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: isCi,
  reporter: "list",
  use: { baseURL },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  // Tests the Workers build, which is what we ship. Run `npm run build` first.
  webServer: {
    command: "npm run start:worker",
    url: `${baseURL}/api/v1/health`,
    reuseExistingServer: !isCi,
    timeout: 120_000,
  },
});
