import { describe, expect, it } from "vitest";
import {
  chords,
  chordsToMeasureFour,
} from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type { TestEvent } from "#state/harmonicAnalysis/observations/passageForTest.ts";

/** The pattern of each modulation the engine has not ruled out once the passage is heard, as "label: pattern id". */
function modulationsIn(events: readonly TestEvent[]): readonly string[] {
  const snapshot = snapshotsOf(events).at(-1);
  return [...(snapshot?.hypotheses.values() ?? [])].flatMap((each) =>
    each.kind === "Modulation" && each.status !== "Closed"
      ? [`${each.label}: ${each.pattern.id}`]
      : [],
  );
}

describe("modulations heard by the engine", () => {
  it("hears C major moving to A♭ major through the shared C as a common-tone modulation", () => {
    const events = chordsToMeasureFour(
      ["C3", "E4", "G4", "C5"],
      ["Ab2", "Eb4", "Ab4", "C5"],
      ["Eb3", "Db4", "G4", "Bb4"],
      ["Ab2", "Eb4", "Ab4", "C5"],
    );
    expect(modulationsIn(events)).toContain(
      "C major → A♭ major: common-tone-modulation",
    );
  });

  it("hears C major moving to G major through a chord of both keys as a pivot-chord modulation", () => {
    const events = chordsToMeasureFour(
      ["C3", "E4", "G4", "C5"],
      ["A2", "E4", "A4", "C5"],
      ["D3", "D4", "F#4", "A4"],
      ["G2", "D4", "G4", "B4"],
    );
    expect(modulationsIn(events)).toContain("C major → G major: modulation");
  });

  it("hears C minor moving to A minor through a respelled diminished seventh as an enharmonic modulation", () => {
    const events = chordsToMeasureFour(
      ["C3", "Eb4", "G4", "C5"],
      ["B2", "D4", "F4", "Ab4"],
      ["A2", "C4", "E4", "A4"],
      ["E3", "D4", "G#4", "B4"],
      ["A2", "C4", "E4", "A4"],
    );
    expect(modulationsIn(events)).toContain(
      "C minor → A minor: enharmonic-modulation",
    );
  });
});
