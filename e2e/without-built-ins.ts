import { test as base } from "@playwright/test";

export { expect, type Page } from "@playwright/test";

/**
 * A Playwright test whose app ships no built-in pieces.
 * Tests of other features use it, so that the library holds only their fixtures and no built-in pieces are analysed in the background.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route("**/built-in/manifest.json", (route) =>
      route.fulfill({ json: [] }),
    );
    await page.route("**/built-in/collections.json", (route) =>
      route.fulfill({ json: [] }),
    );
    await page.route("**/built-in/piece-grades.json", (route) =>
      route.fulfill({ status: 404 }),
    );
    await use(page);
  },
});
