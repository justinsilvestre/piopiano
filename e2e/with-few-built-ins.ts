import { test as base } from "@playwright/test";

export { expect, type Page } from "@playwright/test";

/**
 * The built-in pieces these tests ship, with the grade each is given:
 * five Baroque minuets from Bach's notebook, four of them at Grade 3, and two Romantic preludes by Chopin.
 */
const shippedGrades: Record<string, number> = {
  "bach-minuet-in-f-bwv-anh-113": 3,
  "bach-minuet-in-g-bwv-anh-114": 2,
  "bach-minuet-in-g-minor-anh-115": 3,
  "bach-minuet-in-g-bwv-anh-116": 3,
  "bach-minuet-in-c-minor-bwv-anh-121": 3,
  "chopin-prelude-op28-7": 7,
  "chopin-prelude-op28-20": 6,
};

/**
 * A Playwright test whose app ships only a few built-in pieces, with grades fixed by the test.
 * Library tests use it, so that their counts do not change when the shipped pieces or their grades do.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route("**/built-in/manifest.json", async (route) => {
      const response = await route.fetch();
      const entries: { id: string }[] = await response.json();
      await route.fulfill({
        response,
        json: entries.filter((entry) => entry.id in shippedGrades),
      });
    });
    await page.route("**/built-in/piece-grades.json", async (route) => {
      const response = await route.fetch();
      const shipped = await response.json();
      await route.fulfill({
        response,
        json: { ...shipped, grades: shippedGrades },
      });
    });
    await use(page);
    // A test can end while a handler is still reading the shipped file.
    await page.unrouteAll({ behavior: "ignoreErrors" });
  },
});
