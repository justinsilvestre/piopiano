import { expect, type Page, test } from "./without-built-ins";

/** What the gallery's figure for one item says about its score. */
type Sample = {
  itemId: string;
  expectedSteps: string;
  foundSteps: string;
  expectedNotes: string;
  foundNotes: string;
};

const levels = [
  "Initial",
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `Level ${n}`),
];

async function samplesAt(page: Page, level: string): Promise<Sample[]> {
  await page.goto("/dev/scales");
  await page.getByLabel("Level").selectOption({ label: level });
  const figures = page.locator("figure.scale-sample");
  await expect(figures.first()).toBeVisible();
  await expect
    .poll(
      () =>
        figures.evaluateAll((all) =>
          all.every((figure) => (figure as HTMLElement).dataset.foundSteps),
        ),
      { timeout: 60000 },
    )
    .toBe(true);
  return figures.evaluateAll((all) =>
    all.map((figure) => ({ ...(figure as HTMLElement).dataset }) as Sample),
  );
}

/** The items whose score the score reader read differently from the notes the item should have. */
function misread(samples: Sample[]): string[] {
  return samples
    .filter(
      (sample) =>
        sample.foundSteps !== sample.expectedSteps ||
        sample.foundNotes !== sample.expectedNotes,
    )
    .map(
      (sample) =>
        `${sample.itemId}: ${sample.foundSteps} of ${sample.expectedSteps} steps`,
    );
}

for (const level of levels) {
  test(`every scale and arpeggio at ${level} is read from its score with the notes it should have`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    expect(misread(await samplesAt(page, level))).toEqual([]);
  });
}
