import { describe, expect, it } from "vitest";
import { bassNoteOf } from "#state/harmonicAnalysis/engine/bassHypotheses.ts";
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
    const own = bassNoteOf(heard, snapshot.hypotheses, chord);
    const taken = basses.find(
      (each) => each.from <= step.from && step.from < each.to,
    );
    const bass = snapshot.hypotheses.get(taken?.id ?? "");
    const note = bass?.kind === "Bass" ? noteOf(heard, bass.noteId) : undefined;
    return note?.pitchClass === own?.pitchClass ? [] : [step.from];
  });
}

describe("rankChordsAndBasses", () => {
  it("hears each chord on the best path over the bass it names", () => {
    expect(contradictionsOf(sixFourOverStoppedBass)).toEqual([]);
  });
});
