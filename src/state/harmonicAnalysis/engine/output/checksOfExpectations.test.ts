import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { chordsOf } from "#state/harmonicAnalysis/engine/expectations/expectationsForTest.ts";
import { expectationsHeard } from "#state/harmonicAnalysis/engine/expectations/expectationsHeard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  goneAgainstStrongly,
  likeliestScoreOf,
  rivalScoresOf,
  scorecardOf,
  totalAtStrength,
  totalOf,
} from "#state/harmonicAnalysis/engine/output/checksOfExpectations.ts";
import { likeliestWayOfHearing } from "#state/harmonicAnalysis/engine/ranking/wayOfHearing.ts";

/** The opening of Clementi's Sonatina as heard at its last note: C major throughout, with G major offered beside it. */
const last = analyse(observe(steps)).at(-1);
if (last === undefined) throw new Error("The passage has no events.");
const held = expectationsHeard(
  last.expectations,
  last.hypotheses,
  likeliestWayOfHearing(last.rankings),
);
const scorecard = scorecardOf(held);
const lineOf = (groundId: string) =>
  scorecard.find((line) => line.groundId === groundId);

describe("scorecardOf", () => {
  it("counts the expectations met for each rule", () => {
    expect(lineOf("dominant-resolves")?.counts.Met).toBe(3);
  });

  it("counts the expectations that rest on a pattern's definition by the pattern", () => {
    expect(lineOf("passing-tone")?.counts.GoneAgainst).toBe(0);
  });

  it("gives each rule the strength its source words it with", () => {
    expect(lineOf("chordal-seventh-falls")?.strength).toBe("AlmostAlways");
  });

  it("gives a pattern's definition no strength", () => {
    expect(lineOf("passing-tone")?.strength).toBeUndefined();
  });
});

describe("totalOf", () => {
  it("adds up as many expectations as the way of hearing holds", () => {
    const { Met, GoneAgainst, Released, Open } = totalOf(scorecard);
    expect(Met + GoneAgainst + Released + Open).toBe(held.length);
  });
});

describe("totalAtStrength", () => {
  const counts = {
    Met: 0,
    GoneAgainst: 0,
    Released: 0,
    Lapsed: 0,
    Open: 0,
  };
  const lines = [
    { groundId: "a", strength: "Usually", counts: { ...counts, Met: 2 } },
    { groundId: "b", strength: "Often", counts: { ...counts, Met: 5 } },
    { groundId: "c", strength: undefined, counts: { ...counts, Met: 3 } },
    { groundId: "d", strength: undefined, counts: { ...counts, Met: 4 } },
  ] as const;

  it("adds up only the rules worded with the given strength", () => {
    expect(totalAtStrength(lines, "Usually").Met).toBe(2);
  });

  it("adds up the lines with no strength when given none", () => {
    expect(totalAtStrength(lines, undefined).Met).toBe(7);
  });
});

describe("goneAgainstStrongly", () => {
  /** C major, G⁷ with its seventh on top, and C major with the melody rising from that seventh. */
  const seventhRising = snapshotsOf(
    chordsOf([
      ["E5", "G4", "C3"],
      ["F5", "B4", "G2"],
      ["G5", "C5", "C3"],
    ]),
  ).at(-1);

  it("lists the expectations gone against whose rule is worded as almost always", () => {
    const heldThere =
      seventhRising &&
      expectationsHeard(
        seventhRising.expectations,
        seventhRising.hypotheses,
        likeliestWayOfHearing(seventhRising.rankings),
      );
    expect(
      goneAgainstStrongly(heldThere ?? []).map((each) => each.label),
    ).toContain("F down by step");
  });
});

describe("rivalScoresOf", () => {
  /** The one rival key at the end: G major, in which the F♯ and its chords are heard differently. */
  const rival = rivalScoresOf(last).find((each) => each.kind === "Key");

  it("names the hypothesis off the best path that the rival way of hearing takes", () => {
    expect(rival?.hypothesisId).toBe("key:0:G");
  });

  it("counts how the music answered what the rival way of hearing expects", () => {
    expect(totalOf(rival?.lines ?? []).Met).toBeGreaterThan(0);
  });

  it("counts apart from the likeliest way of hearing, whose key expects other notes", () => {
    expect(rival?.lines).not.toEqual(likeliestScoreOf(last));
  });
});
