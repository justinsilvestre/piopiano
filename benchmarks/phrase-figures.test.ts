import { describe, expect, it } from "vitest";
import { keyForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { PhraseHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { phrase } from "#state/harmonicAnalysis/patterns/cadence.ts";
import { phraseFiguresOf } from "./phrase-figures";

/** Events a quarter note apart over eight measures of a whole note each. */
const ONSETS = Array.from({ length: 32 }, (_, index) => index / 4);
const SCORE = {
  spans: new Map(
    Array.from({ length: 8 }, (_, index) => [
      index + 1,
      { start: index, length: 1 },
    ]),
  ),
  beatLengthAt: () => 0.25,
};

const phraseOf = (
  start: number,
  goal: number,
  status: PhraseHypothesis["status"],
): PhraseHypothesis => ({
  ...keyForTest(`phrase:${start}:${goal}`, [start, goal + 4]),
  kind: "Phrase",
  layer: "Phrase",
  pattern: phrase,
  cadenceIds: [],
  goal,
  status,
});

const readingOf = (hypotheses: readonly PhraseHypothesis[]) => ({
  hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
  likelihoods: new Map<string, number>(),
});

/** At first a phrase over the first four measures; at the end it is set aside for a phrase of eight measures. */
const snapshots = ONSETS.map((_, event) =>
  readingOf(
    event < 20
      ? [phraseOf(0, 12, "Ended")]
      : [phraseOf(0, 12, "Unlikely"), phraseOf(0, 28, "Ended")],
  ),
);

const figures = () =>
  phraseFiguresOf(
    { expert: "DCML", phrases: [{ start: 0, end: 3 }] },
    snapshots,
    { onsets: ONSETS, minutes: 0.5 },
    SCORE,
  );

describe("phraseFiguresOf", () => {
  it("finds the expert's phrase named at the time, a measure after its goal", () => {
    expect(figures().references[0]?.atTheTime).toBe("Named");
  });

  it("finds it sharing only its start with a phrase in hindsight", () => {
    expect(figures().references[0]?.hindsight).toBe("OtherBounds");
  });

  it("says where the phrase begins and ends", () => {
    expect(figures().references[0]?.where).toBe("m1 b1 to m4 b1");
  });

  it("lists the goals of phrases the expert does not end there, in hindsight", () => {
    expect(figures().falseInHindsight).toEqual(["m8 b1"]);
  });
});

describe("phraseFiguresOf by level", () => {
  it("reads the engine's phrases at level 1", () => {
    expect(figures().levels[0]?.references[0]?.hindsight).toBe("OtherBounds");
  });

  it("finds the expert's phrase never named at level 2 where no cadenced group is heard", () => {
    expect(figures().levels[1]?.references[0]?.hindsight).toBe("NeverNamed");
  });

  it("takes the higher level where neither level names the expert's phrase", () => {
    expect(figures().bestLevel).toBe(2);
  });

  it("counts the L-measure's triples in hindsight", () => {
    expect(figures().triples?.reference).toBeGreaterThan(0);
  });
});

describe("phraseFiguresOf at a phrase begun on the goal before", () => {
  const elided = () =>
    phraseFiguresOf(
      {
        expert: "DCML",
        phrases: [
          { start: 0, end: 3 },
          { start: 3, end: 7, elided: true },
        ],
      },
      snapshots,
      { onsets: ONSETS, minutes: 0.5 },
      SCORE,
    );

  it("reads what the engine begins there", () => {
    expect(elided().references[1]?.overlap?.startInHindsight).toBe(false);
  });

  it("reads nothing of the kind at a phrase that is not elided", () => {
    expect(elided().references[0]?.overlap).toBeUndefined();
  });
});
