import { describe, expect, it } from "vitest";
import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import {
  likelihoodChanges,
  likelihoodConditions,
} from "#state/harmonicAnalysis/engine/likelihoodChanges.ts";

/** A key, ranked, and a chord that rests on it. Chords are not ranked here, so the chord follows the key. */
const hypotheses = new Map(
  [
    keyForTest("key", [0, undefined]),
    chordForTest("chord", [0, undefined], ["key"]),
  ].map((each) => [each.id, each]),
);
const keys: Ranking = {
  best: [],
  alternatives: [{ id: "key", shortfall: 1, path: [] }],
  margin: 6,
};

const changesFrom = (
  before: Readonly<Record<string, number>>,
  after: Readonly<Record<string, number>>,
) =>
  likelihoodChanges(
    hypotheses,
    [keys],
    new Map(Object.entries(before)),
    new Map(Object.entries(after)),
  );

describe("likelihoodChanges", () => {
  it("finds a hypothesis that became likelier strengthened", () => {
    expect(changesFrom({ key: 0.5 }, { key: 0.75 })[0]?.kind).toBe(
      "Strengthened",
    );
  });

  it("finds a hypothesis that became less likely weakened", () => {
    expect(changesFrom({ key: 0.5 }, { key: 0.25 })[0]?.kind).toBe("Weakened");
  });

  it("finds nothing for a hypothesis as likely as before", () => {
    expect(changesFrom({ key: 0.5 }, { key: 0.5 })).toEqual([]);
  });

  it("finds nothing for a hypothesis that was not live before", () => {
    expect(changesFrom({}, { key: 0.5 })).toEqual([]);
  });

  it("finds nothing for a hypothesis that is no longer live", () => {
    expect(changesFrom({ key: 0.5 }, {})).toEqual([]);
  });

  it("says that a ranked hypothesis gained on its rivals", () => {
    expect(changesFrom({ key: 0.5 }, { key: 0.75 })[0]?.reasons).toEqual([
      { condition: likelihoodConditions.ranked, isMet: true, noteIds: [] },
    ]);
  });

  it("says that a ranked hypothesis lost to its rivals", () => {
    expect(changesFrom({ key: 0.5 }, { key: 0.25 })[0]?.reasons).toEqual([
      { condition: likelihoodConditions.ranked, isMet: false, noteIds: [] },
    ]);
  });

  it("names what a hypothesis rests on as the reason it became likelier with it", () => {
    const changes = changesFrom(
      { key: 0.5, chord: 0.5 },
      { key: 0.75, chord: 0.75 },
    );
    expect(
      changes.find((each) => each.hypothesisId === "chord")?.reasons,
    ).toEqual([
      {
        condition: likelihoodConditions.resting,
        isMet: true,
        noteIds: [],
        via: "key",
      },
    ]);
  });

  it("names what a hypothesis rests on as the reason it became less likely with it", () => {
    const changes = changesFrom(
      { key: 0.5, chord: 0.5 },
      { key: 0.25, chord: 0.25 },
    );
    expect(
      changes.find((each) => each.hypothesisId === "chord")?.reasons,
    ).toEqual([
      {
        condition: likelihoodConditions.resting,
        isMet: false,
        noteIds: [],
        via: "key",
      },
    ]);
  });
});
