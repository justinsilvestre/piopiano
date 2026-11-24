import { describe, expect, it } from "vitest";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  ChordHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { chordOfNumeral } from "../references/chord-of-numeral";
import {
  followedOffering,
  isFollowed,
  wasFollowedAt,
} from "./followed-offering";
import { readingAt, standingOf } from "./reading-standing";

const unlikely = (chord: ChordHypothesis): ChordHypothesis => ({
  ...chord,
  status: "Unlikely",
});

const closed = (chord: ChordHypothesis): ChordHypothesis => ({
  ...chord,
  status: "Closed",
});

/** A snapshot holding the C-major key and the given C-major chord, with nothing preferred. */
function snapshotWith(chord: Hypothesis) {
  const hypotheses = [keyForTest("k", [0, undefined]), chord];
  return {
    hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
    likelihoods: new Map<string, number>(),
    rankings: {},
  };
}

const tonic = {
  layer: "Chord" as const,
  key: key("C"),
  chord: chordOfNumeral("I", key("C")),
};

/** The standing of I at event 1, in the snapshot after event 1, when the chord was as given after events 0 and 1. */
function standingAtOne(atZero: Hypothesis, atOne: Hypothesis) {
  const snapshots = [snapshotWith(atZero), snapshotWith(atOne)];
  return standingOf(
    readingAt(snapshots[1] ?? snapshotWith(atOne)),
    1,
    tonic,
    followedOffering(snapshots),
  ).standing;
}

const open = chordForTest("c", [0, undefined]);

describe("isFollowed", () => {
  it("holds of an unlikely chord still sounding", () => {
    expect(isFollowed(unlikely(open))).toBe(true);
  });

  it("does not hold of a closed chord", () => {
    expect(isFollowed(closed(open))).toBe(false);
  });

  it("does not hold of an unlikely chord whose span has ended", () => {
    expect(isFollowed(unlikely(chordForTest("c", [0, 2])))).toBe(false);
  });

  it("does not hold of a live chord", () => {
    expect(isFollowed(open)).toBe(false);
  });
});

describe("standingOf, counting followed chords as offered", () => {
  it("finds a reading held by a chord still followed offered", () => {
    expect(standingAtOne(open, unlikely(open))).toBe("RankedBehind");
  });

  it("finds a reading held by a chord that was live there set aside", () => {
    expect(standingAtOne(open, closed(open))).toBe("SetAside");
  });

  it("finds a reading held only by a span never brought up to date never opened", () => {
    expect(standingAtOne(closed(open), closed(open))).toBe("NeverOpened");
  });
});

describe("wasFollowedAt", () => {
  const sounding = chordForTest("c", [0, undefined]);
  const snapshots = [
    snapshotWith(sounding),
    snapshotWith(sounding),
    snapshotWith(unlikely(sounding)),
  ];

  it("finds a hypothesis dropped while open followed up to the last event at which it was live", () => {
    expect(wasFollowedAt(snapshots, 2)(unlikely(sounding), 1)).toBe(true);
  });

  it("finds it not followed after the last event at which it was live", () => {
    expect(wasFollowedAt(snapshots, 2)(unlikely(sounding), 2)).toBe(false);
  });

  it("reads no snapshot after the one given", () => {
    expect(wasFollowedAt(snapshots, 0)(unlikely(sounding), 1)).toBe(false);
  });
});
