import { describe, expect, it } from "vitest";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { reachesAt } from "#state/harmonicAnalysis/engine/expectations/expectationsForTest.ts";
import { noteTendencyExpectations } from "#state/harmonicAnalysis/engine/expectations/expectationsOfScaleDegrees.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { nameOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";

/** The outcome of each expectation of the rule about the named note, such as "Ab4", once the passage is heard; "Open" where none has come. */
function outcomesOf(
  events: readonly TestEvent[],
  ruleId: string,
  noteName: string,
): readonly string[] {
  const snapshot = snapshotsOf(events).at(-1);
  if (snapshot === undefined) return [];
  return noteTendencyExpectations(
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

describe("noteTendencyExpectations", () => {
  describe("in a major key with its sixth degree lowered", () => {
    const events = chords(
      cMajorTonic,
      ["F3", "F4", "Ab4", "C5"],
      dominant,
      cMajorTonic,
    );

    it("expects the lowered sixth to fall to the fifth, and finds it met", () => {
      expect(
        outcomesOf(events, "lowered-sixth-falls-in-major", "Ab4"),
      ).toContain("Met");
    });
  });

  describe("in a minor key whose sixth degree rises to the leading tone", () => {
    const events = chords(
      cMinorTonic,
      ["F3", "F4", "Ab4", "C5"],
      ["G2", "D4", "B4", "D5"],
      cMinorTonic,
    );

    it("expects the sixth to fall to the fifth, and finds it gone against", () => {
      expect(outcomesOf(events, "minor-sixth-falls", "Ab4")).toContain(
        "GoneAgainst",
      );
    });
  });

  describe("when IV goes back to I", () => {
    const events = chords(
      ["C3", "G4", "C5", "E5"],
      ["F3", "A4", "C5", "F5"],
      ["C3", "G4", "C5", "E5"],
    );

    it("expects the fourth degree in the melody to fall to the third, and finds it met", () => {
      expect(outcomesOf(events, "fourth-degree-falls", "F5")).toContain("Met");
    });

    it("expects nothing of the fourth degree in the bass", () => {
      expect(outcomesOf(events, "fourth-degree-falls", "F3")).toEqual([]);
    });
  });

  describe("in a minor key whose sixth degree is the root of VI", () => {
    const events = chords(
      cMinorTonic,
      ["Ab3", "Eb4", "Ab4", "C5"],
      ["G2", "D4", "G4", "B4"],
      cMinorTonic,
    );

    it("expects nothing of the sixth degree", () => {
      expect(outcomesOf(events, "minor-sixth-falls", "Ab4")).toEqual([]);
    });
  });
});

describe("noteTendencyExpectations of a cadential six-four", () => {
  const events = chords(
    cMajorTonic,
    ["F3", "F4", "A4", "C5"],
    ["G2", "C4", "E4", "G4"],
    ["G2", "B3", "D4", "G4"],
    cMajorTonic,
  );

  /** The note each expectation of the rule about the third above the bass expects first, by its MIDI number. */
  function firstExpectedOf(noteMidi: number): readonly number[] {
    const snapshot = snapshotsOf(events).at(-1);
    if (snapshot === undefined) return [];
    return noteTendencyExpectations(
      snapshot.heard,
      snapshot.hypotheses,
      reachesAt(snapshot),
    )
      .filter(
        (each) =>
          each.ground.kind === "Tendency" &&
          each.ground.rule.id === "cadential-six-four-upper-notes-fall" &&
          each.about.kind === "Note" &&
          snapshot.heard.notes[each.about.noteId]?.midi === noteMidi,
      )
      .flatMap((each) => {
        const first = each.projected[0];
        return first?.kind === "Note" ? [first.midi] : [];
      });
  }

  it("expects the E above the bass first to fall to the D of the key's scale", () => {
    expect(firstExpectedOf(64)).toEqual([62]);
  });
});
