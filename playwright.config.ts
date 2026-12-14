import { defineConfig, devices } from "@playwright/test";

/**
 * Pages that exist only in development builds, such as the galleries under /dev, are tested against a dev server of their own.
 * It is never reused, so that a dev server already running from another checkout is not tested by mistake.
 */
const devServerPort = Number(process.env.E2E_DEV_PORT ?? 5199);
const devServerUrl = `http://localhost:${devServerPort}`;

/** Separate checkouts that run end-to-end tests at the same time each set their own E2E_PREVIEW_PORT, so that none tests another's build. */
const previewPort = Number(process.env.E2E_PREVIEW_PORT ?? 4173);
const previewUrl = `http://localhost:${previewPort}`;

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: previewUrl, trace: "on-first-retry" },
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
      command: `npm run build && npm run preview -- --port ${previewPort} --strictPort`,
      url: previewUrl,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npm run dev -- --port ${devServerPort} --strictPort`,
      url: devServerUrl,
      reuseExistingServer: false,
    },
  ],
});
