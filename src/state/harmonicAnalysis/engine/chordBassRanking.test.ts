import { describe, expect, it } from "vitest";
import { bassNoteOf } from "#state/harmonicAnalysis/engine/bassUnder.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  heardUpTo,
  noteOf,
} from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
  type TestNote,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";

const right = (name: string, length: number): TestNote => ({ name, length });
/** A left-hand note in the lower of its two notated voices. */
const bass = (name: string): TestNote => ({
  name,
  length: 0.25,
  hand: "LeftHand",
  voice: 6,
});
const leftChord = (names: readonly string[]) =>
  names.map((name): TestNote => ({ name, length: 0.25, hand: "LeftHand" }));

/**
 * ii⁶ in D major, then a six-four struck by the left hand a step above the bass it leaves, then V⁷ and I:
 * the bass of beat 1 may be heard on through its rest, or the six-four's lowest note, which carries on the voice above it, may take over.
 */
const sixFourOverStoppedBass: readonly TestEvent[] = [
  { at: 0, notes: [bass("G3"), ...leftChord(["B3", "E4"]), right("G5", 0.25)] },
  { at: 0.25, notes: [...leftChord(["A3", "D4", "F#4"]), right("F#5", 0.25)] },
  { at: 0.5, notes: [...leftChord(["A3", "C#4", "G4"]), right("E5", 0.25)] },
  { at: 0.75, notes: [bass("D3"), ...leftChord(["F#3"]), right("D5", 0.25)] },
  { at: 1, notes: [right("D5", 0.25)] },
];

/** The events where a chord on the best path begins over a bass on the best path that is not the bass it was opened over. */
function contradictionsOf(events: readonly TestEvent[]): readonly number[] {
  const observations = observe(stepsOf(events));
  const snapshot = snapshotsOf(events).at(-1) as Snapshot;
  const heard = heardUpTo(observations, snapshot.heard.eventIndex);
  const basses = snapshot.rankings.Bass?.best ?? [];
  return (snapshot.rankings.Chord?.best ?? []).flatMap((step) => {
    const chord = snapshot.hypotheses.get(step.id);
    if (chord?.kind !== "Chord") return [];
    const own = bassNoteOf(heard, chord, step.from);
    const taken = basses.find(
      (each) => each.from <= step.from && step.from < each.to,
    );
    const bass = snapshot.hypotheses.get(taken?.id ?? "");
    const note = bass?.kind === "Bass" ? noteOf(heard, bass.noteId) : undefined;
    return note?.pitchClass === own?.pitchClass ? [] : [step.from];
  });
}

const low = (name: string, length = 0.25): TestNote => ({
  name,
  length,
  hand: "LeftHand",
});

/**
 * V⁷–I in C major, the tonic held through the next downbeat while its bass falls to G there, then V⁷ and I:
 * the bass reaching the tonic's fifth under it, as at Mozart K. 545/3 m. 69.
 */
const tonicOverNewBass: readonly TestEvent[] = [
  { at: 0, notes: [low("G2"), right("B4", 0.25), right("F4", 0.25)] },
  { at: 0.25, notes: [low("C3"), right("C5", 0.25), right("E4", 0.25)] },
  { at: 0.5, notes: [low("C3"), right("G4", 0.25), right("E4", 0.25)] },
  { at: 0.75, notes: [low("C3"), right("E5", 0.25), right("G4", 0.25)] },
  { at: 1, notes: [low("G2"), right("E5", 0.25), right("C5", 0.25)] },
  { at: 1.25, notes: [low("G2"), right("D5", 0.25), right("B4", 0.25)] },
  { at: 1.5, notes: [low("G2"), right("F4", 0.25), right("B4", 0.25)] },
  { at: 1.75, notes: [low("C3"), right("C5", 0.5), right("E4", 0.5)] },
];

/** The Roman numerals the best path takes at the event, in the key it takes there. */
function numeralsTakenAt(
  events: readonly TestEvent[],
  event: number,
): readonly string[] {
  const snapshot = snapshotsOf(events).at(-1) as Snapshot;
  const at = (kind: "Chord" | "Key") =>
    snapshot.rankings[kind]?.best.find(
      (each) => each.from <= event && event < each.to,
    )?.id;
  const key = snapshot.hypotheses.get(at("Key") ?? "");
  return [...snapshot.hypotheses.values()].flatMap((each) =>
    each.kind === "Numeral" &&
    each.chordId === at("Chord") &&
    key?.kind === "Key" &&
    each.restsOn.includes(key.id) &&
    each.start <= event &&
    (each.end === undefined || event < each.end)
      ? [each.numeral.text]
      : [],
  );
}

/** An eighth note in the left hand, or a sixteenth in the right. */
const eighth = (name: string): TestNote => ({
  name,
  length: 1 / 8,
  hand: "LeftHand",
});
const sixteenth = (name: string): TestNote => ({ name, length: 1 / 16 });

/**
 * I, then IV, ii and V in C major over a bass of eighths, F on the off-beat, D on beat 2 and G on the off-beat after it, then I:
 * the D may be heard on under the G, which falls between beats, as at Mozart K. 282/3 m. 100.
 */
const bassOfEighths: readonly TestEvent[] = [
  { at: 0, notes: [eighth("C3"), right("E4", 1 / 8), right("G4", 1 / 8)] },
  { at: 0.125, notes: [eighth("F3"), sixteenth("F4")] },
  { at: 0.1875, notes: [sixteenth("D4")] },
  { at: 0.25, notes: [eighth("D3"), sixteenth("E4")] },
  { at: 0.3125, notes: [sixteenth("F4")] },
  { at: 0.375, notes: [eighth("G3"), sixteenth("D4")] },
  { at: 0.4375, notes: [sixteenth("B3")] },
  { at: 0.5, notes: [low("C3"), right("C4", 0.25)] },
  { at: 0.75, notes: [low("C3"), right("E4", 0.25)] },
];

/** I, IV, V⁷ and I in C major, then E minor over E in the bass. */
const mediantAfterTonic: readonly TestEvent[] = [
  { at: 0, notes: [low("C3"), right("E4", 0.25), right("G4", 0.25)] },
  { at: 0.25, notes: [low("F3"), right("F4", 0.25), right("A4", 0.25)] },
  { at: 0.5, notes: [low("G2"), right("F4", 0.25), right("B4", 0.25)] },
  { at: 0.75, notes: [low("C3"), right("E4", 0.25), right("C5", 0.25)] },
  { at: 1, notes: [low("E3"), right("G4", 0.25), right("B4", 0.25)] },
];

const statusOf = (events: readonly TestEvent[], id: string) =>
  (snapshotsOf(events).at(-1) as Snapshot).hypotheses.get(id)?.status;

describe("rankChordsAndBasses", () => {
  describe("when a rival reading of the bass takes chords of its own", () => {
    it("keeps the chord heard over the bass struck on the beat", () => {
      expect(statusOf(bassOfEighths, "chord:2:Dm")).toBe("Ended");
    });

    it("keeps the root-position chord over the bass struck between beats", () => {
      expect(statusOf(bassOfEighths, "chord:5:G")).toBe("Ended");
    });
  });

  it("hears each chord on the best path over the bass it names", () => {
    expect(contradictionsOf(sixFourOverStoppedBass)).toEqual([]);
  });

  describe("when the tonic of the likeliest major key opens", () => {
    it("takes it as the usual reading over its third", () => {
      const snapshot = snapshotsOf(mediantAfterTonic).at(-1) as Snapshot;
      const tonic = snapshot.hypotheses.get("chord:3:C");
      expect(tonic?.kind === "Chord" && tonic.isUsualOverThird).toBe(true);
    });
  });

  describe("when the bass moves to another member under a chord", () => {
    it("names the chord with the new inversion there", () => {
      expect(numeralsTakenAt(tonicOverNewBass, 4)).toEqual(["I⁶₄"]);
    });
  });
});
