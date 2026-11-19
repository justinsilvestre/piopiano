import { describe, expect, it } from "vitest";
import {
  chords,
  chordsToMeasureFour,
  labelsOf,
} from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { TestEvent } from "#state/harmonicAnalysis/observations/passageForTest.ts";

const tonic = ["C3", "E4", "G4", "C5"];

/** A note at the end of the fourth measure, by which the chord that began the measure has lasted two beats. */
const afterTheRest = { at: 3.5, notes: [{ name: "E5", length: 0.25 }] };

describe("cadences heard by the engine", () => {
  it("hears V in root position leading to I⁶ as an evaded cadence", () => {
    const events = chords(
      tonic,
      ["G2", "D4", "G4", "B4"],
      ["E3", "C4", "G4", "C5"],
    );
    expect(labelsOf(events, "Cadence")).toContain("Evaded cadence in C major");
  });

  it("hears no evaded cadence where V leads to I in root position", () => {
    const events = chords(tonic, ["G2", "D4", "G4", "B4"], tonic);
    expect(labelsOf(events, "Cadence")).not.toContain(
      "Evaded cadence in C major",
    );
  });

  it("hears IV leading to I as a plagal cadence", () => {
    const events = chordsToMeasureFour(tonic, ["F3", "F4", "A4", "C5"], tonic);
    expect(labelsOf(events, "Cadence")).toContain("Plagal cadence in C major");
  });

  it("hears V in root position leading to vi as a deceptive cadence", () => {
    const events = chordsToMeasureFour(
      tonic,
      ["G2", "D4", "G4", "B4"],
      ["A2", "C4", "E4", "C5"],
    );
    expect(labelsOf(events, "Cadence")).toContain(
      "Deceptive cadence in C major",
    );
  });

  it("hears iv⁶ leading to V in minor as a Phrygian half cadence", () => {
    const events = chordsToMeasureFour(
      ["A2", "E4", "A4", "C5"],
      ["F3", "D4", "A4", "D5"],
      ["E3", "E4", "G#4", "B4"],
    );
    expect(labelsOf([...events, afterTheRest], "Cadence")).toContain(
      "Phrygian half cadence in A minor",
    );
  });

  it("hears no half cadence while the note the melody reaches over V has not lasted a beat", () => {
    const events = chordsToMeasureFour(tonic, ["G2", "D4", "G4", "B4"]);
    expect(labelsOf(events, "Cadence")).not.toContain(
      "Half cadence in C major",
    );
  });

  it("hears a half cadence once the melody has come to rest over V", () => {
    const events = chordsToMeasureFour(tonic, ["G2", "D4", "G4", "B4"]);
    expect(labelsOf([...events, afterTheRest], "Cadence")).toContain(
      "Half cadence in C major",
    );
  });

  it("hears V⁶ leading to I as an inverted imperfect authentic cadence", () => {
    const events = chordsToMeasureFour(tonic, ["B2", "D4", "G4", "D5"], tonic);
    expect(labelsOf(events, "Cadence")).toContain(
      "Inverted imperfect authentic cadence in C major",
    );
  });

  it("hears vii°⁶ leading to I as a leading-tone imperfect authentic cadence", () => {
    const events = chordsToMeasureFour(tonic, ["D3", "F4", "B4", "D5"], tonic);
    expect(labelsOf(events, "Cadence")).toContain(
      "Leading-tone imperfect authentic cadence in C major",
    );
  });

  it("hears no cadence on a tonic heard without its root", () => {
    const events = chords(
      ["Bb2", "D4", "F4", "Bb4"],
      ["Eb3", "G4", "C5"],
      ["F3", "A4", "C5"],
      ["D3", "F4", "D5"],
    );
    expect(labelsOf(events, "Cadence")).not.toContain(
      "Evaded cadence in B♭ major",
    );
  });

  it("ends a cadence's goal where the goal chord ends, though its bass moves to another member first", () => {
    const events = chords(
      ...Array.from({ length: 5 }, () => tonic),
      ["G2", "D4", "F4", "B4"],
      tonic,
      ["E3", "C4", "G4", "C5"],
      ["F2", "C4", "F4", "A4"],
      ["F2", "C4", "F4", "A4"],
    );
    expect(goalEndsOf(events, "Perfect authentic cadence in C major")).toEqual([
      events.length - 2,
    ]);
  });
});

/** Where the goals of the live cadences with the label end, once the whole passage is heard. */
function goalEndsOf(
  events: readonly TestEvent[],
  label: string,
): readonly (number | undefined)[] {
  const snapshot = snapshotsOf(events).at(-1);
  return [...(snapshot?.hypotheses.values() ?? [])].flatMap((each) =>
    each.kind === "Cadence" && isLive(each) && each.label === label
      ? [each.goalEnd]
      : [],
  );
}
