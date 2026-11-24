import { describe, expect, it } from "vitest";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { bytesOfSnapshots, snapshotsOfBytes } from "./saved-snapshots.ts";

/** A phrase that moves from C major to its dominant, so that keys, chords, embellishments, and a cadence are all heard. */
const toTheDominant: readonly TestEvent[] = [
  ["C5", "E4", "C3"],
  ["D5", "F4", "B2"],
  ["E5", "G4", "C3"],
  ["C5", "A4", "F3"],
  ["D5", "A4", "F#3"],
  ["B4", "G4", "G3"],
  ["D5", "B4", "G2"],
  ["A4", "F#4", "D3"],
  ["G4", "D4", "G2"],
].map((names, index) => ({
  at: index / 2,
  notes: names.map((name, voice) => ({
    name,
    length: index === 8 ? 1 : 0.5,
    hand: voice === 2 ? ("LeftHand" as const) : undefined,
  })),
}));

const fresh = snapshotsOf(toTheDominant);
const saved = () => snapshotsOfBytes(bytesOfSnapshots(fresh));

/** Each snapshot's maps as lists of entries, in the order they iterate. */
const mapsOf = (snapshots: typeof fresh) =>
  snapshots.map((each) => ({
    hypotheses: [...each.hypotheses],
    likelihoods: [...each.likelihoods],
    expectations: [...each.expectations],
  }));

describe("snapshotsOfBytes", () => {
  it("gives back a snapshot for each event", () => {
    expect(saved()).toHaveLength(fresh.length);
  });

  it("gives back each snapshot's hypotheses, likelihoods, and expectations in the same order", () => {
    expect(mapsOf(saved())).toEqual(mapsOf(fresh));
  });

  it("gives back each snapshot's size of map", () => {
    expect(saved().map((each) => each.hypotheses.size)).toEqual(
      fresh.map((each) => each.hypotheses.size),
    );
  });

  it("gives back each snapshot's changes", () => {
    expect(saved().map((each) => each.changes)).toEqual(
      fresh.map((each) => each.changes),
    );
  });

  it("gives back each snapshot's rankings", () => {
    expect(saved().map((each) => each.rankings)).toEqual(
      fresh.map((each) => each.rankings),
    );
  });

  it("gives back each snapshot's reaches", () => {
    expect(saved().map((each) => each.reaches)).toEqual(
      fresh.map((each) => each.reaches),
    );
  });

  it("gives back what each snapshot has heard", () => {
    expect(saved().map((each) => each.heard)).toEqual(
      fresh.map((each) => each.heard),
    );
  });

  it("gives back no snapshots for a passage with no events", () => {
    expect(snapshotsOfBytes(bytesOfSnapshots([]))).toEqual([]);
  });
});
