import { describe, expect, it } from "vitest";
import {
  hindsightStart,
  isBeyondHindsight,
  keyHindsightStart,
  likelihoodsKept,
  settledFinder,
} from "#state/harmonicAnalysis/engine/hindsight.ts";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/observations/passageForTest.ts";
import {
  phrase,
  phraseBegun,
} from "#state/harmonicAnalysis/patterns/cadence.ts";

/** Two half notes in each measure of 4/4, for the given number of measures: event 2m is the downbeat of measure m + 1. */
function halvesFor(measures: number) {
  return observe(
    stepsOf(
      Array.from({ length: 2 * measures }, (_, index) => ({
        at: index / 2,
        notes: [{ name: "C4", length: 0.5 }],
      })),
    ),
  );
}

const observations = halvesFor(40);

/** At the test passages' 100 quarter notes a minute, a half note lasts 1.2 seconds, so the 30 seconds of hindsight span 25 events and the 20 of the key's span 16⅔. */
describe("hindsightStart", () => {
  it("is the first event while less than 30 seconds have been heard", () => {
    expect(hindsightStart(heardUpTo(observations, 20))).toBe(0);
  });

  it("is the first event less than 30 seconds before the latest", () => {
    expect(hindsightStart(heardUpTo(observations, 60))).toBe(35);
  });

  it("counts the time between measures across a repeat", () => {
    const repeated = observe(
      stepsOf(
        Array.from({ length: 60 }, (_, index) => ({
          at: (index % 30) / 2,
          notes: [{ name: "C4", length: 0.5 }],
        })),
      ),
    );
    expect(hindsightStart(heardUpTo(repeated, 50))).toBe(25);
  });
});

describe("keyHindsightStart", () => {
  it("is the first event less than 20 seconds before the latest", () => {
    expect(keyHindsightStart(heardUpTo(observations, 60))).toBe(44);
  });
});

describe("isBeyondHindsight", () => {
  it("holds for a hypothesis whose span ended before the start", () => {
    const chord = chordForTest("chord", [2, 5]);
    expect(isBeyondHindsight(chord, 5)).toBe(true);
  });

  it("does not hold for a hypothesis whose span reaches the start", () => {
    const chord = chordForTest("chord", [2, 6]);
    expect(isBeyondHindsight(chord, 5)).toBe(false);
  });

  it("does not hold for an open hypothesis, however early it began", () => {
    const chord = chordForTest("chord", [0, undefined]);
    expect(isBeyondHindsight(chord, 5)).toBe(false);
  });
});

describe("likelihoodsKept", () => {
  const hypotheses = new Map([
    ["early", chordForTest("early", [0, 3])],
    ["late", chordForTest("late", [3, 9])],
  ]);
  const before = new Map([
    ["early", 0.5],
    ["late", 0.5],
  ]);
  const isSettled = (id: string) =>
    isBeyondHindsight(hypotheses.get(id) ?? chordForTest(id, [0, 9]), 5);

  it("keeps the likelihood a settled hypothesis had", () => {
    expect(likelihoodsKept(before, hypotheses, isSettled).get("early")).toBe(
      0.5,
    );
  });

  it("keeps nothing for a hypothesis within hindsight", () => {
    expect(likelihoodsKept(before, hypotheses, isSettled).has("late")).toBe(
      false,
    );
  });
});

describe("settledFinder", () => {
  describe("for an unlikely numeral with no end", () => {
    const numeralOver = (chordEnd: number | undefined) =>
      settledFinder(
        new Map<string, Hypothesis>([
          ["chord", chordForTest("chord", [0, chordEnd])],
          [
            "numeral",
            {
              ...chordForTest("numeral", [0, undefined], ["chord"]),
              kind: "Numeral",
              status: "Unlikely",
              chordId: "chord",
            } as unknown as Hypothesis,
          ],
        ]),
        5,
      )("numeral");

    it("settles it where its chord ended before the start", () => {
      expect(numeralOver(3)).toBe(true);
    });

    it("does not settle it while its chord sounds", () => {
      expect(numeralOver(undefined)).toBe(false);
    });
  });

  describe("for a closed numeral with no end", () => {
    const closedOver = (chordEnd: number | undefined) =>
      settledFinder(
        new Map<string, Hypothesis>([
          ["chord", chordForTest("chord", [0, chordEnd])],
          [
            "numeral",
            {
              ...chordForTest("numeral", [0, undefined], ["chord"]),
              kind: "Numeral",
              status: "Closed",
              chordId: "chord",
            } as unknown as Hypothesis,
          ],
        ]),
        5,
      )("numeral");

    it("settles it where its chord ended before the start", () => {
      expect(closedOver(3)).toBe(true);
    });

    it("does not settle it while its chord sounds", () => {
      expect(closedOver(undefined)).toBe(false);
    });
  });

  describe("for a numeral with no end, on a chord closed with no end", () => {
    const numeralFrom = (start: number) =>
      settledFinder(
        new Map<string, Hypothesis>([
          [
            "chord",
            { ...chordForTest("chord", [start, undefined]), status: "Closed" },
          ],
          [
            "numeral",
            {
              ...chordForTest("numeral", [start, undefined], ["chord"]),
              kind: "Numeral",
              status: "Closed",
              chordId: "chord",
            } as unknown as Hypothesis,
          ],
        ]),
        5,
      );

    it("settles the chord where it began before the start", () => {
      expect(numeralFrom(4)("chord")).toBe(true);
    });

    it("settles the numeral where its chord began before the start", () => {
      expect(numeralFrom(4)("numeral")).toBe(true);
    });

    it("does not settle the chord where it began at the start", () => {
      expect(numeralFrom(5)("chord")).toBe(false);
    });
  });

  describe("for a succession set aside with no end", () => {
    const successionOver = (
      status: "Unlikely" | "Open",
      laterChordEnd: number | undefined,
    ) =>
      settledFinder(
        new Map<string, Hypothesis>([
          ["first", chordForTest("first", [0, 2])],
          ["second", chordForTest("second", [2, laterChordEnd])],
          [
            "succession",
            {
              ...chordForTest(
                "succession",
                [0, undefined],
                ["first", "second"],
              ),
              kind: "Succession",
              status,
            } as unknown as Hypothesis,
          ],
        ]),
        5,
      )("succession");

    it("settles it where the last of its chords ended before the start", () => {
      expect(successionOver("Unlikely", 4)).toBe(true);
    });

    it("does not settle it while one of its chords sounds", () => {
      expect(successionOver("Unlikely", undefined)).toBe(false);
    });

    it("does not settle it where the last of its chords ends after the start", () => {
      expect(successionOver("Unlikely", 6)).toBe(false);
    });

    it("does not settle it while it is open", () => {
      expect(successionOver("Open", 4)).toBe(false);
    });
  });

  describe("for a progression still open", () => {
    const progressionOver = (lastChordEnd: number | undefined) =>
      settledFinder(
        new Map<string, Hypothesis>([
          ["first", chordForTest("first", [0, 2])],
          ["last", chordForTest("last", [2, lastChordEnd])],
          [
            "progression",
            {
              ...chordForTest("progression", [0, undefined], ["first", "last"]),
              kind: "Progression",
              status: "Open",
            } as unknown as Hypothesis,
          ],
        ]),
        5,
      )("progression");

    it("settles it where its last chord ended before the start", () => {
      expect(progressionOver(4)).toBe(true);
    });

    it("does not settle it while its last chord sounds", () => {
      expect(progressionOver(undefined)).toBe(false);
    });

    it("does not settle it where its last chord ends after the start", () => {
      expect(progressionOver(6)).toBe(false);
    });
  });

  describe("for an unlikely tonicization with no end, on an unlikely numeral with no end", () => {
    const tonicizationOver = (chordEnd: number | undefined) =>
      settledFinder(
        new Map<string, Hypothesis>([
          ["chord", chordForTest("chord", [0, chordEnd])],
          [
            "numeral",
            {
              ...chordForTest("numeral", [0, undefined], ["chord"]),
              kind: "Numeral",
              status: "Unlikely",
              chordId: "chord",
            } as unknown as Hypothesis,
          ],
          [
            "tonicization",
            {
              ...chordForTest("tonicization", [0, undefined], ["numeral"]),
              kind: "Tonicization",
              status: "Unlikely",
            } as unknown as Hypothesis,
          ],
        ]),
        5,
      )("tonicization");

    it("settles it where the numeral's chord ended before the start", () => {
      expect(tonicizationOver(3)).toBe(true);
    });

    it("does not settle it while the numeral's chord sounds", () => {
      expect(tonicizationOver(undefined)).toBe(false);
    });
  });

  describe("for a phrase with no end, resting on a cadence whose goal still sounds", () => {
    const phraseFrom = (start: number, status: string) =>
      settledFinder(
        new Map<string, Hypothesis>([
          [
            "cadence",
            {
              ...chordForTest("cadence", [start, undefined]),
              kind: "Cadence",
              goalStart: 8,
              goalEnd: undefined,
            } as unknown as Hypothesis,
          ],
          [
            "phrase",
            {
              ...chordForTest("phrase", [start, undefined], ["cadence"]),
              kind: "Phrase",
              pattern: phrase,
              status,
              cadenceIds: ["cadence"],
            } as unknown as Hypothesis,
          ],
        ]),
        5,
      )("phrase");

    it("settles it where it is unlikely and began before the start", () => {
      expect(phraseFrom(4, "Unlikely")).toBe(true);
    });

    it("settles it where it is closed and began before the start", () => {
      expect(phraseFrom(4, "Closed")).toBe(true);
    });

    it("does not settle it where it began at the start", () => {
      expect(phraseFrom(5, "Unlikely")).toBe(false);
    });

    it("does not settle it while it is open", () => {
      expect(phraseFrom(4, "Open")).toBe(false);
    });
  });

  describe("for a closed melodic line with no end", () => {
    const lineFrom = (start: number) =>
      settledFinder(
        new Map<string, Hypothesis>([
          [
            "line",
            {
              ...chordForTest("line", [start, undefined]),
              kind: "Line",
              status: "Closed",
            } as unknown as Hypothesis,
          ],
        ]),
        5,
      )("line");

    it("settles it where it began before the start", () => {
      expect(lineFrom(4)).toBe(true);
    });

    it("does not settle it where it began at the start", () => {
      expect(lineFrom(5)).toBe(false);
    });
  });

  describe("for an unlikely phrase under way", () => {
    const begunAt = (start: number) =>
      settledFinder(
        new Map<string, Hypothesis>([
          [
            "begun",
            {
              ...chordForTest("begun", [start, undefined]),
              kind: "Phrase",
              pattern: phraseBegun,
              status: "Unlikely",
            } as unknown as Hypothesis,
          ],
        ]),
        5,
      )("begun");

    it("settles it where it began before the start", () => {
      expect(begunAt(4)).toBe(true);
    });

    it("does not settle it where it began at the start", () => {
      expect(begunAt(5)).toBe(false);
    });
  });

  const isSettledAmong = (key: ReturnType<typeof keyForTest>) =>
    settledFinder(
      new Map<string, Hypothesis>([
        ["key", key],
        ["chord", chordForTest("chord", [0, 3], ["key"])],
      ]),
      5,
    );

  it("settles a hypothesis that ended before the start, resting on one that did too", () => {
    expect(isSettledAmong(keyForTest("key", [0, 4]))("chord")).toBe(true);
  });

  it("settles a hypothesis resting on a key still open, since how the key stands there is final", () => {
    expect(isSettledAmong(keyForTest("key", [0, undefined]))("chord")).toBe(
      true,
    );
  });

  it("does not settle a hypothesis resting on another still open", () => {
    expect(
      settledFinder(
        new Map<string, Hypothesis>([
          ["open", chordForTest("open", [0, undefined])],
          ["chord", chordForTest("chord", [0, 3], ["open"])],
        ]),
        5,
      )("chord"),
    ).toBe(false);
  });

  it("does not settle a hypothesis it does not know", () => {
    expect(isSettledAmong(keyForTest("key", [0, 4]))("other")).toBe(false);
  });
});
