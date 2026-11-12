import { chooseMode, startMode } from "./piece-page";
import { expect, type Page, test } from "./without-built-ins";

/** The items of the Initial scales level, in the order the level lists them. */
const initialItems = [
  "scale.c-major.right.1-octave",
  "scale.c-major.left.1-octave",
  "scale.d-natural-minor.right.1-octave",
  "scale.d-natural-minor.left.1-octave",
  "scale.c-major.contrary.c.fifth",
  "arpeggio.c-major.right.fifth",
  "arpeggio.c-major.left.fifth",
  "arpeggio.d-minor.right.fifth",
  "arpeggio.d-minor.left.fifth",
];

const dayMs = 86400000;

/** A practice sitting from memory of the first item of the Initial level. */
const firstItemPractice = "/scales/practice/scale.c-major.right.1-octave";

/** A practice sitting from memory of a Level 6 scale, played with half-note beats. */
const levelSixPractice =
  "/scales/practice/scale.d-harmonic-minor.together.d.4-octaves";

type SeededAttempt = { itemId: string; notes: number; daysAgo: number };

/** What the test harness records: the metronome's clicks and the steps of the last score the score reader read. */
type Recorded = {
  clicks: { when: number; context: BaseAudioContext }[];
  steps: {
    timestamp: number;
    bpm: number;
    timeSignature: { beats: number; beatType: number };
    notes: { midi: number; tiedFromPrevious: boolean }[];
  }[];
};

/**
 * Records the metronome's clicks, which are the only square-wave sounds the app makes,
 * and the steps every score sheet reports when its score is read.
 */
function recordClicksAndSteps() {
  const recorded: Recorded = { clicks: [], steps: [] };
  (window as unknown as { recorded: Recorded }).recorded = recorded;
  const start = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (when) {
    if (this.type === "square")
      recorded.clicks.push({ when: when ?? 0, context: this.context });
    return start.call(this, when);
  };
  document.addEventListener(
    "score-loaded",
    (event) => {
      recorded.steps = (event as CustomEvent).detail.steps;
    },
    true,
  );
}

/** Opens the app with the given scales level and attempts already stored. */
async function startWith(
  page: Page,
  level: number,
  attempts: SeededAttempt[] = [],
) {
  await page.addInitScript(recordClicksAndSteps);
  await page.goto("/scales");
  await expect(
    page.getByRole("heading", { name: "Scales and arpeggios", exact: true }),
  ).toBeVisible();
  await page.evaluate(
    ({ level, attempts, dayMs }) =>
      new Promise<void>((resolve) => {
        const opened = indexedDB.open("piopiano");
        opened.onsuccess = () => {
          const tx = opened.result.transaction(
            ["settings", "scaleAttempts"],
            "readwrite",
          );
          const now = Date.now();
          tx.objectStore("settings").put(
            { level, levelSetAt: now - 30 * dayMs, dailyGoal: 3 },
            "scales",
          );
          attempts.forEach((attempt, index) => {
            tx.objectStore("scaleAttempts").put({
              id: `seeded-${index}`,
              itemId: attempt.itemId,
              kind: "daily",
              level,
              notes: attempt.notes,
              timing: attempt.notes,
              flow: 1,
              tempoBpm: 54,
              startedAt: now - attempt.daysAgo * dayMs,
              durationMs: 10000,
            });
          });
          tx.oncomplete = () => resolve();
        };
      }),
    { level, attempts, dayMs },
  );
  await page.reload();
}

/** Counts the records in each of the given IndexedDB stores. */
function storedCounts(page: Page, stores: string[]) {
  return page.evaluate(
    (names) =>
      new Promise<Record<string, number>>((resolve) => {
        const opened = indexedDB.open("piopiano");
        opened.onsuccess = () => {
          const tx = opened.result.transaction(names);
          const counts: Record<string, number> = {};
          for (const name of names) {
            const request = tx.objectStore(name).count();
            request.onsuccess = () => {
              counts[name] = request.result;
            };
          }
          tx.oncomplete = () => resolve(counts);
        };
      }),
    stores,
  );
}

/** The stored scales level, or null before one is chosen. */
function storedScalesLevel(page: Page) {
  return page.evaluate(
    () =>
      new Promise<number | null>((resolve) => {
        const opened = indexedDB.open("piopiano");
        opened.onsuccess = () => {
          const request = opened.result
            .transaction("settings")
            .objectStore("settings")
            .get("scales");
          request.onsuccess = () => resolve(request.result?.level ?? null);
        };
      }),
  );
}

/** The seconds between the first two clicks once they are scheduled. */
async function firstBeatSeconds(page: Page) {
  const recorded = () =>
    page.evaluate(
      () =>
        (window as unknown as { recorded: Recorded }).recorded.clicks.length,
    );
  await expect.poll(recorded).toBeGreaterThan(1);
  return page.evaluate(() => {
    const [first, second] = (window as unknown as { recorded: Recorded })
      .recorded.clicks;
    return (second?.when ?? 0) - (first?.when ?? 0);
  });
}

/**
 * Presses the button that starts a run, then plays every step of the last score read on the fake keyboard, each at the moment it is due:
 * after a one-measure count-in from the first click, at the score's tempo.
 */
async function startAndPlayInTime(page: Page, buttonName: string) {
  await page.evaluate(() => {
    (window as unknown as { recorded: Recorded }).recorded.clicks = [];
  });
  await page.getByRole("button", { name: buttonName, exact: true }).click();
  await page.evaluate(async () => {
    const recorded = (window as unknown as { recorded: Recorded }).recorded;
    while (recorded.clicks.length === 0)
      await new Promise((resolve) => setTimeout(resolve, 10));
    const [{ when, context }] = recorded.clicks as [Recorded["clicks"][0]];
    // Plays each step when its sound reaches the speakers, as a player hearing it would.
    const heardAfterMs = (audio: AudioContext, at: number) => {
      const { contextTime = 0, performanceTime = 0 } =
        audio.getOutputTimestamp();
      return performanceTime + (at - contextTime) * 1000 - performance.now();
    };
    const steps = recorded.steps.filter((step) => step.notes.length > 0);
    const first = steps[0];
    if (!first) return;
    const secondsPerWholeNote = 240 / first.bpm;
    const countIn =
      (first.timeSignature.beats / first.timeSignature.beatType) *
      secondsPerWholeNote;
    await Promise.all(
      steps.map(
        (step) =>
          new Promise<void>((resolve) => {
            const keys = [
              ...new Set(
                step.notes
                  .filter((note) => !note.tiedFromPrevious)
                  .map((note) => note.midi),
              ),
            ];
            const due = when + countIn + step.timestamp * secondsPerWholeNote;
            setTimeout(
              () => {
                for (const key of keys) window.piopiano.noteOn(key);
                setTimeout(() => {
                  for (const key of keys) window.piopiano.noteOff(key);
                  resolve();
                }, 80);
              },
              heardAfterMs(context as AudioContext, due),
            );
          }),
      ),
    );
  });
}

async function playScale(page: Page, midis: number[]) {
  for (const midi of midis) {
    await page.evaluate((note) => window.piopiano.noteOn(note), midi);
    await page.evaluate((note) => window.piopiano.noteOff(note), midi);
  }
}

/** Plays the first item of the Initial level through from its score in Learn mode. */
async function learnFromScore(page: Page) {
  await startWith(page, 0);
  await page
    .getByRole("link", { name: /^C major scale, right hand, one octave/ })
    .click();
  await startMode(page, "Learn");
  await expect(page.getByText("Play: C4")).toBeVisible();
  await playScale(
    page,
    [60, 62, 64, 65, 67, 69, 71, 72, 71, 69, 67, 65, 64, 62, 60],
  );
  await expect(
    page.getByRole("dialog", { name: "Learn summary" }),
  ).toBeVisible();
}

test.describe("the scales home", () => {
  test("lists the chosen level's scales and arpeggios grouped by kind", async ({
    page,
  }) => {
    await page.goto("/scales");
    await page.getByRole("button", { name: /^Level 2\b/ }).click();
    await expect(
      page.getByRole("heading", { name: "Level 2 of 8" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { level: 3 })).toHaveText([
      "Scales, one hand",
      "Scales, hands together",
      "Contrary-motion scales",
      "Chromatic scales",
      "Arpeggios, one hand",
    ]);
  });

  test("names each scale and arpeggio in full with its standing", async ({
    page,
  }) => {
    await page.goto("/scales");
    await page.getByRole("button", { name: /^Level 2\b/ }).click();
    await expect(
      page.getByRole("link", {
        name: "G major scale, hands together, two octaves coming up",
      }),
    ).toBeVisible();
  });

  test("keeps the chosen level after a reload", async ({ page }) => {
    await page.goto("/scales");
    await page.getByRole("button", { name: /^Initial\b/ }).click();
    await expect(
      page.getByRole("heading", { name: "Initial level" }),
    ).toBeVisible();
    await expect.poll(() => storedScalesLevel(page)).toBe(0);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Initial level" }),
    ).toBeVisible();
  });

  test("is linked from the sight-reading home with its level", async ({
    page,
  }) => {
    await startWith(page, 3);
    await page.goto("/sight-reading");
    await expect(
      page.locator(".scales-panel").getByRole("link", { name: "Level 3 of 8" }),
    ).toBeVisible();
  });

  test("offers the first scale of a new level to learn from its score", async ({
    page,
  }) => {
    await startWith(page, 0);
    await expect(
      page
        .getByRole("listitem")
        .filter({ has: page.getByRole("link", { name: "Learn" }) }),
    ).toContainText(/C major scale, right hand, one octave\s*new/);
  });
});

test.describe("a scale opened with its score", () => {
  test("is shown as a score without the hands picker for one hand", async ({
    page,
  }) => {
    await startWith(page, 0);
    await page
      .getByRole("link", { name: /^C major scale, left hand, one octave/ })
      .click();
    await expect(page.locator("score-sheet svg").first()).toBeVisible();
    await expect(page.getByRole("group", { name: "Hands" })).toHaveCount(0);
  });

  test("records a Learn run through the whole score as a scale attempt", async ({
    page,
  }) => {
    await learnFromScore(page);
    await expect
      .poll(() =>
        storedCounts(page, ["pieces", "attempts", "sections", "scaleAttempts"]),
      )
      .toEqual({ pieces: 0, attempts: 0, sections: 0, scaleAttempts: 1 });
  });

  test("is offered from memory once it has been played through from the score", async ({
    page,
  }) => {
    await learnFromScore(page);
    await page.goto("/scales");
    await expect(page.getByRole("link", { name: "From memory" })).toBeVisible();
  });

  test("records a Perform run through the whole score as a scale attempt", async ({
    page,
  }) => {
    await startWith(page, 0);
    await page
      .getByRole("link", { name: /^C major arpeggio, right hand/ })
      .click();
    await chooseMode(page, "Perform");
    await startAndPlayInTime(page, "Start");
    await expect(
      page.getByRole("dialog", { name: "Perform summary" }),
    ).toBeVisible({ timeout: 15000 });
    await expect
      .poll(() =>
        storedCounts(page, ["pieces", "attempts", "sections", "scaleAttempts"]),
      )
      .toEqual({ pieces: 0, attempts: 0, sections: 0, scaleAttempts: 1 });
  });

  test("offers to play it from memory", async ({ page }) => {
    await startWith(page, 0);
    await page
      .getByRole("link", { name: /^C major scale, left hand, one octave/ })
      .click();
    await page.getByRole("link", { name: "Play from memory" }).click();
    await expect(page.getByText(/^Run 1 of 3 · From memory/)).toBeVisible();
  });
});

test.describe("a scale practiced from memory", () => {
  test("names the scale and its tempo in quarter notes up to Level 4", async ({
    page,
  }) => {
    await startWith(page, 0);
    await page.goto(firstItemPractice);
    await expect(
      page.getByText("Right hand · One octave · Quarter note = 54"),
    ).toBeVisible();
  });

  test("clicks on quarter notes at the level's speed up to Level 4", async ({
    page,
  }) => {
    await startWith(page, 0);
    await page.goto(firstItemPractice);
    await page.getByRole("button", { name: "Start", exact: true }).click();
    expect(await firstBeatSeconds(page)).toBeCloseTo(60 / 54, 2);
  });

  test("names its tempo in half notes from Level 5", async ({ page }) => {
    await startWith(page, 6);
    await page.goto(levelSixPractice);
    await expect(
      page.getByText("Hands together · Four octaves · Half note = 72"),
    ).toBeVisible();
  });

  test("clicks on half notes at the level's speed from Level 5", async ({
    page,
  }) => {
    await startWith(page, 6);
    await page.goto(levelSixPractice);
    await page.getByRole("button", { name: "Start", exact: true }).click();
    expect(await firstBeatSeconds(page)).toBeCloseTo(60 / 72, 2);
  });

  test("hides the notation, then shows it marked after a run played in time, and marks the scale practiced today", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await startWith(page, 0);
    await page.goto(firstItemPractice);
    await expect(
      page.getByRole("heading", {
        name: "C major scale, right hand, one octave",
      }),
    ).toBeVisible();
    const score = page.locator("score-sheet");
    await expect(score).toBeHidden();

    const playing = startAndPlayInTime(page, "Start");
    await expect(page.getByText("Count-in…")).toBeVisible();
    await expect(score).toBeHidden();
    await expect(page.getByText("Playing", { exact: true })).toBeVisible();
    await expect(score).toBeHidden();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await playing;

    const result = page.getByRole("region", { name: "Result" });
    await expect(result).toBeVisible({ timeout: 15000 });
    await expect(result.locator(".exercise-score-notes")).toHaveText("100%");
    await expect(score).toBeVisible();
    await expect(score.locator(".note-marked")).toHaveCount(15);
    expect(await page.locator("main").ariaSnapshot()).toContain("Piano");

    await page.goto("/scales");
    await expect(
      page.getByRole("img", { name: "practiced today" }),
    ).toBeVisible();
  });

  test("counts its runs", async ({ page }) => {
    await startWith(page, 0);
    await page.goto(firstItemPractice);
    await expect(page.getByText(/^Run 1 of 3 · /)).toBeVisible();
  });

  test("keeps the hidden score out of the accessibility tree", async ({
    page,
  }) => {
    await startWith(page, 0);
    await page.goto(firstItemPractice);
    await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { recorded: Recorded }).recorded.steps,
        ),
      )
      .not.toEqual([]);
    expect(await page.locator("main").ariaSnapshot()).not.toContain("Piano");
  });

  test("leaves the page unscrollable while the score is hidden", async ({
    page,
  }) => {
    await startWith(page, 6);
    await page.goto(levelSixPractice);
    await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { recorded: Recorded }).recorded.steps,
        ),
      )
      .not.toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollHeight <= window.innerHeight,
      ),
    ).toBe(true);
  });
});

test.describe("scales standing and the level check", () => {
  /** Every Initial item played well on earlier days, except the first, which has two good attempts so far. */
  const nearlyAllPlayedWell = initialItems.flatMap((itemId, index) =>
    (index === 0 ? [3, 2] : [3, 2, 1]).map((daysAgo) => ({
      itemId,
      notes: 0.95,
      daysAgo,
    })),
  );

  test("a scale played well from memory is marked played well, and a passed level check raises the level", async ({
    page,
  }) => {
    test.setTimeout(120000);
    await startWith(page, 0, nearlyAllPlayedWell);
    await expect(
      page.getByText("The level check unlocks when you play every scale"),
    ).toBeVisible();

    await page.goto(firstItemPractice);
    await expect(
      page.getByRole("heading", {
        name: "C major scale, right hand, one octave",
      }),
    ).toBeVisible();
    await startAndPlayInTime(page, "Start");
    await expect(
      page
        .getByRole("region", { name: "Result" })
        .locator(".exercise-score-notes"),
    ).toHaveText("100%", { timeout: 15000 });

    await page.goto("/scales");
    await expect(
      page.getByRole("link", {
        name: "C major scale, right hand, one octave played well",
      }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Take the level check" }).click();

    for (let picked = 0; picked < 3; picked++) {
      await startAndPlayInTime(page, "Start");
      await page
        .getByRole("button", { name: /^(Next|See the result)$/ })
        .click({ timeout: 15000 });
    }
    await expect(
      page.getByRole("heading", { name: "Scales level check passed" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();
    await expect(
      page.getByRole("heading", { name: "Level 1 of 8" }),
    ).toBeVisible();
  });
});

test.describe("Home's training card", () => {
  test("offers a scale of the chosen level to learn", async ({ page }) => {
    await startWith(page, 0);
    await page.goto("/");
    await expect(
      page
        .getByRole("region", { name: "Training" })
        .getByRole("link", { name: "Learn" }),
    ).toBeVisible();
  });
});
