import { describe, expect, it } from "vitest";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import { openingChordOf } from "#state/harmonicAnalysis/engine/layers/keys/keyOpening.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

/** The opening chord as the key layer reads it at the last event: from the hypotheses and the chord path held after the event before. */
function openingChordAtEnd(events: readonly TestEvent[]) {
  const observations = observe(stepsOf(events));
  const snapshots = analyse(observations);
  const before = snapshots.at(-2);
  return openingChordOf(
    heardUpTo(observations, snapshots.length - 1),
    before?.hypotheses ?? new Map(),
    before?.rankings.Chord?.best ?? [],
  );
}

const I = ["C3", "E4", "G4", "C5"];
const IV = ["F3", "F4", "A4", "C5"];
const V = ["G2", "D4", "G4", "B4"];
const II_SIX = ["F3", "D4", "A4", "D5"];
const VI = ["A2", "C4", "E4", "A4"];

/** The chords in half notes after a pickup of a half note: the first falls on beat 3, before the first downbeat. */
function chordsAfterPickup(
  ...voicings: readonly (readonly string[])[]
): readonly TestEvent[] {
  return chords(...voicings).map((event) => ({ ...event, at: event.at + 0.5 }));
}

/** Two notes in the right hand, a third apart, as a melody in thirds begins: A4 under F♯5, then on in D major. */
const thirdsInD: readonly TestEvent[] = [
  ["A4", "F#5"],
  ["G4", "E5"],
  ["F#4", "D5"],
  ["E4", "C#5"],
  ["F#4", "D5"],
].map((names, index) => ({
  at: index / 2,
  notes: names.map((name) => ({ name, length: 0.5 })),
}));

describe("openingChordOf", () => {
  it("gives the tonic of a piece that opens on a triad in root position", () => {
    expect(openingChordAtEnd(chords(I, IV, V, I, V))?.tonic).toBe(0);
  });

  it("gives nothing where the piece opens on a triad over another member than its root", () => {
    expect(openingChordAtEnd(chords(II_SIX, V, I, IV, V))).toBeUndefined();
  });

  it("gives nothing where two upper voices open the piece with no bass under them", () => {
    expect(openingChordAtEnd(thirdsInD)).toBeUndefined();
  });

  describe("after a pickup", () => {
    it("gives the tonic of the triad at the downbeat where the pickup holds its dominant", () => {
      expect(openingChordAtEnd(chordsAfterPickup(V, I, IV, V, I))?.tonic).toBe(
        0,
      );
    });

    it("gives the tonic of the triad at the downbeat where the pickup holds the same triad", () => {
      expect(openingChordAtEnd(chordsAfterPickup(I, I, IV, V, I))?.tonic).toBe(
        0,
      );
    });

    it("gives nothing where the pickup holds another chord than the triad at the downbeat or its dominant", () => {
      expect(
        openingChordAtEnd(chordsAfterPickup(I, VI, IV, V, I)),
      ).toBeUndefined();
    });
  });

  it("gives nothing before the chord path holds the downbeat", () => {
    expect(openingChordAtEnd(chords(I, IV))).toBeUndefined();
  });
});
