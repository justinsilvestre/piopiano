import { describe, expect, it } from "vitest";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { reachesAt } from "#state/harmonicAnalysis/engine/expectations/expectationsForTest.ts";
import { chromaticNoteExpectations } from "#state/harmonicAnalysis/engine/expectations/expectationsOfChromaticNotes.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { nameOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";

/** The outcome of each expectation of the rule about the named note, such as "F#4", once the passage is heard; "Open" where none has come. */
function outcomesOf(
  events: readonly TestEvent[],
  ruleId: string,
  noteName: string,
): readonly string[] {
  const snapshot = snapshotsOf(events).at(-1);
  if (snapshot === undefined) return [];
  return chromaticNoteExpectations(
    snapshot.heard,
    snapshot.hypotheses,
    reachesAt(snapshot),
  )
    .filter((each) => {
      const note =
        each.about.kind === "Note"
          ? snapshot.heard.notes[each.about.noteId]
          : undefined;
      const name =
        note && `${nameOf(note.spelling)}${Math.floor(note.midi / 12) - 1}`;
      return (
        each.ground.kind === "Tendency" &&
        each.ground.rule.id === ruleId &&
        name === noteName.replace("b", "♭").replace("#", "♯")
      );
    })
    .map((each) => each.answers[0]?.outcome ?? "Open");
}

const cMajorTonic = ["C3", "E4", "G4", "C5"];
const cMinorTonic = ["C3", "Eb4", "G4", "C5"];
const dominant = ["G2", "D4", "G4", "B4"];

describe("chromaticNoteExpectations", () => {
  describe("when V/V leads to V in a major key", () => {
    const events = chords(
      cMajorTonic,
      ["D3", "F#4", "A4", "D5"],
      dominant,
      cMajorTonic,
    );

    it("expects the raised fourth degree to go on up, and finds it met", () => {
      expect(outcomesOf(events, "altered-note-goes-on", "F#4")).toContain(
        "Met",
      );
    });
  });

  describe("when V⁷/IV leads to IV in a major key", () => {
    const events = chords(
      cMajorTonic,
      ["C3", "C4", "E4", "Bb4"],
      ["F3", "C4", "F4", "A4"],
    );

    it("expects the lowered seventh degree to go on down, and finds it met", () => {
      expect(outcomesOf(events, "altered-note-goes-on", "Bb4")).toContain(
        "Met",
      );
    });
  });

  describe("when a raised note turns back down", () => {
    const events = chords(
      cMajorTonic,
      ["D3", "F#4", "A4", "D5"],
      ["F3", "F4", "A4", "C5"],
    );

    it("finds the expectation gone against", () => {
      expect(outcomesOf(events, "altered-note-goes-on", "F#4")).toContain(
        "GoneAgainst",
      );
    });
  });

  describe("when a German augmented sixth goes to V in a minor key", () => {
    const events = chords(
      cMinorTonic,
      ["Ab2", "F#3", "C4", "Eb4"],
      ["G2", "G3", "B3", "D4"],
      cMinorTonic,
    );

    it("expects the raised fourth degree to rise to the fifth, and finds it met", () => {
      expect(
        outcomesOf(events, "augmented-sixth-resolves-outward", "F#3"),
      ).toContain("Met");
    });

    it("expects the lowered sixth degree to fall to the fifth, and finds it met", () => {
      expect(
        outcomesOf(events, "augmented-sixth-resolves-outward", "Ab2"),
      ).toContain("Met");
    });
  });

  describe("when the raised fourth degree of an Italian augmented sixth falls back", () => {
    const events = chords(
      cMinorTonic,
      ["Ab2", "C4", "F#4"],
      ["G2", "B3", "F4"],
      cMinorTonic,
    );

    it("finds the expectation gone against", () => {
      expect(
        outcomesOf(events, "augmented-sixth-resolves-outward", "F#4"),
      ).toContain("GoneAgainst");
    });
  });
});
