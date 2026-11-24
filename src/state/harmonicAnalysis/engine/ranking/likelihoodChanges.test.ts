import { describe, expect, it } from "vitest";
import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import type { Detour } from "#state/harmonicAnalysis/detour.ts";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import {
  likelihoodChanges,
  likelihoodConditions,
} from "#state/harmonicAnalysis/engine/ranking/likelihoodChanges.ts";

const noDetour: Detour = { keptBefore: 0, own: [], rejoinsAt: 0 };

/** A key, ranked, and a chord that rests on it. Chords are not ranked here, so the chord follows the key. */
const hypotheses = new Map(
  [
    keyForTest("key", [0, undefined]),
    chordForTest("chord", [0, undefined], ["key"]),
  ].map((each) => [each.id, each]),
);
const keys: Ranking = {
  best: [],
  alternatives: [{ id: "key", shortfall: 1, detour: noDetour }],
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

  it("finds nothing for a hypothesis whose likelihood moves within the band the screen names with one word", () => {
    expect(changesFrom({ key: 0.5 }, { key: 0.65 })).toEqual([]);
  });

  it("finds a hypothesis that falls from full likelihood weakened", () => {
    expect(changesFrom({ key: 1 }, { key: 0.9 })[0]?.kind).toBe("Weakened");
  });

  it("finds nothing for a hypothesis that was not live before", () => {
    expect(changesFrom({}, { key: 0.5 })).toEqual([]);
  });

  it("finds nothing for a hypothesis that is no longer live", () => {
    expect(changesFrom({ key: 0.5 }, {})).toEqual([]);
  });

  it("says that a ranked hypothesis gained on its rivals", () => {
    expect(changesFrom({ key: 0.5 }, { key: 0.75 })[0]?.reasons).toEqual([
      {
        condition: likelihoodConditions.ranked,
        isMet: true,
        isFinding: true,
        noteIds: [],
      },
    ]);
  });

  it("says that a ranked hypothesis lost to its rivals", () => {
    expect(changesFrom({ key: 0.5 }, { key: 0.25 })[0]?.reasons).toEqual([
      {
        condition: likelihoodConditions.rankedFallen,
        isMet: false,
        isFinding: true,
        noteIds: [],
      },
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
        isFinding: true,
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
        condition: likelihoodConditions.restingFallen,
        isMet: false,
        isFinding: true,
        noteIds: [],
        via: "key",
      },
    ]);
  });

  it("gives the finding it is handed for a ranked hypothesis, such as the note that told against it", () => {
    const told = {
      condition: "The F♯ lies outside its scale.",
      isMet: false,
      isFinding: true,
      noteIds: [4],
    };
    const changes = likelihoodChanges(
      hypotheses,
      [keys],
      new Map([["key", 0.5]]),
      new Map([["key", 0.25]]),
      () => told,
    );
    expect(changes[0]?.reasons).toEqual([told]);
  });
});
