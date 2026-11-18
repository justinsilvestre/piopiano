import { describe, expect, it } from "vitest";
import {
  chords,
  labelsOf,
} from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";

/** C, D minor, C over E and F, each over a bass rising by step from C3, then the given chord. */
const risingFromTheTonicTo = (last: readonly string[]) =>
  chords(
    ["C3", "E4", "G4", "C5"],
    ["D3", "F4", "A4", "D5"],
    ["E3", "G4", "C5", "E5"],
    ["F3", "A4", "C5", "F5"],
    last,
  );

const heldIn = (events: ReturnType<typeof chords>) =>
  [...(snapshotsOf(events).at(-1)?.hypotheses.values() ?? [])].filter(
    (each): each is Extract<Hypothesis, { kind: "HeldChord" }> =>
      each.kind === "HeldChord" && each.status === "Ended",
  );

describe("held chords heard by the engine", () => {
  describe("over a bass rising by step from the tonic to the dominant in root position", () => {
    const events = risingFromTheTonicTo(["G3", "B4", "D5", "G5"]);

    it("hears the tonic held", () => {
      expect(labelsOf(events, "HeldChord")).toEqual(["C held"]);
    });

    it("holds it from the tonic up to the dominant", () => {
      expect(heldIn(events).map((each) => [each.start, each.end])).toEqual([
        [0, 4],
      ]);
    });

    it("keeps the chords on the surface on the best path", () => {
      expect(
        snapshotsOf(events)
          .at(-1)
          ?.rankings.Chord?.best.some((segment) =>
            segment.id.startsWith("held:"),
          ),
      ).toBe(false);
    });
  });

  it("hears a chord held between two hearings of it, a neighbor chord between them", () => {
    const events = chords(
      ["C3", "E4", "G4", "C5"],
      ["B2", "D4", "G4", "D5"],
      ["C3", "E4", "G4", "C5"],
    );
    expect(heldIn(events).map((each) => [each.start, each.end])).toEqual([
      [0, 2],
    ]);
  });

  it("hears no chord held where the bass leaps", () => {
    const events = chords(
      ["C3", "E4", "G4", "C5"],
      ["F3", "A4", "C5", "F5"],
      ["C3", "E4", "G4", "C5"],
    );
    expect(labelsOf(events, "HeldChord")).toEqual([]);
  });

  it("hears no tonic held from its six-four", () => {
    const events = chords(
      ["G2", "C4", "E4", "G4"],
      ["A2", "C4", "F4", "A4"],
      ["G2", "C4", "E4", "G4"],
    );
    expect(labelsOf(events, "HeldChord")).toEqual([]);
  });

  it("hears no chord held up to a dominant in first inversion", () => {
    const events = chords(["C3", "E4", "G4", "C5"], ["B2", "D4", "G4", "D5"]);
    expect(labelsOf(events, "HeldChord")).toEqual([]);
  });
});
