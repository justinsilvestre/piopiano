import { defineConfig, devices } from "@playwright/test";

/** Pages that exist only in development builds, such as the galleries under /dev, are tested against the dev server. */
const devServerUrl = "http://localhost:5174";

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: "http://localhost:4173", trace: "on-first-retry" },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: "**/*.dev.spec.ts",
    },
    {
      name: "chromium-dev",
      use: { ...devices["Desktop Chrome"], baseURL: devServerUrl },
      testMatch: "**/*.dev.spec.ts",
    },
  ],
  webServer: [
    {
      command: "npm run build && npm run preview",
      url: "http://localhost:4173",
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "npm run dev -- --port 5174 --strictPort",
      url: devServerUrl,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
