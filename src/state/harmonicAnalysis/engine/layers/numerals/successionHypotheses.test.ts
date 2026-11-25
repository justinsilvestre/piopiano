import { describe, expect, it } from "vitest";
import {
  chords,
  labelsAtLastEventOf,
  labelsOf,
} from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import type {
  TestEvent,
  TestNote,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

const I = ["C3", "E4", "G4", "C5"];
const V = ["G2", "D4", "G4", "B4"];
const vi = ["A2", "C4", "E4", "A4"];
const E = ["E3", "E4", "G#4", "B4"];
const Ab = ["Ab2", "Eb4", "Ab4", "C5"];
const Eminor = ["E3", "E4", "G4", "B4"];
const iii6 = ["G2", "E4", "G4", "B4"];
const IV = ["F2", "F4", "A4", "C5"];
const i = ["C3", "Eb4", "G4", "C5"];

const right = (name: string, length: number): TestNote => ({ name, length });
const left = (name: string, length: number): TestNote => ({
  name,
  length,
  hand: "LeftHand",
});

/** A chord of the given notes, the first in the left hand, struck at the given time for the given length. */
const struck = (
  at: number,
  length: number,
  [bass, ...upper]: readonly string[],
): TestEvent => ({
  at,
  notes: [
    left(bass as string, length),
    ...upper.map((name) => right(name, length)),
  ],
});

/**
 * I, IV and V⁷ in C major, then I held for a measure, its root above falling to the tonic's seventh B♭ the given time after the tonic arrives,
 * then F major.
 */
const tonicTakingSeventhAfter = (delay: number): readonly TestEvent[] => [
  struck(0, 1 / 4, ["C3", "E4", "G4", "C5"]),
  struck(1 / 4, 1 / 4, ["F2", "F4", "A4", "C5"]),
  struck(1 / 2, 1 / 2, ["G2", "B3", "D4", "F4"]),
  {
    at: 1,
    notes: [
      left("C3", 1),
      right("E4", 1),
      right("G4", 1),
      ...(delay > 0 ? [right("C5", delay)] : []),
    ],
  },
  { at: 1 + delay, notes: [right("Bb4", 1 - delay)] },
  struck(2, 1, ["F2", "F4", "A4", "C5"]),
];

describe("successions heard by the engine", () => {
  it("hears V–vi as a deceptive progression", () => {
    expect(labelsOf(chords(I, V, vi), "Succession")).toContain(
      "V–vi deceptive",
    );
  });

  it("hears no deceptive progression in V–I", () => {
    expect(labelsOf(chords(I, V, I), "Succession")).not.toContain(
      "V–I deceptive",
    );
  });

  it("hears no deceptive progression in V–i, with the minor tonic borrowed in a major key", () => {
    expect(labelsOf(chords(I, IV, V, I, IV, V, i), "Succession")).not.toContain(
      "V–i deceptive",
    );
  });

  describe("in C minor, where V⁶₅ moves to E♭", () => {
    const minorTonic = ["C3", "Eb4", "G4", "C5"];
    const minorSubdominant = ["F2", "Ab4", "C5", "F5"];
    const dominantSixFive = ["B2", "D4", "F4", "G4"];

    it("hears no deceptive progression while E♭ sounds alone", () => {
      expect(
        labelsAtLastEventOf(
          [
            ...chords(minorTonic, minorSubdominant, dominantSixFive),
            { at: 3 / 2, notes: [right("Eb5", 1 / 2)] },
          ],
          "Succession",
        ),
      ).not.toContain("V⁶₅–III deceptive");
    });

    it("hears a deceptive progression once B♭ sounds with E♭", () => {
      expect(
        labelsAtLastEventOf(
          chords(minorTonic, minorSubdominant, dominantSixFive, [
            "Eb3",
            "G4",
            "Bb4",
            "Eb5",
          ]),
          "Succession",
        ),
      ).toContain("V⁶₅–III deceptive");
    });
  });

  describe("where the tonic's seventh enters after the beat the tonic arrives on", () => {
    it("hears no deceptive progression into V⁷/IV", () => {
      expect(
        labelsOf(tonicTakingSeventhAfter(1 / 2), "Succession"),
      ).not.toContain("V⁷–V⁷/IV deceptive");
    });

    it("hears no deceptive progression into V⁷/IV as the seventh is struck", () => {
      expect(
        labelsAtLastEventOf(
          tonicTakingSeventhAfter(1 / 2).slice(0, -1),
          "Succession",
        ),
      ).not.toContain("V⁷–V⁷/IV deceptive");
    });
  });

  describe("where the tonic's seventh sounds on the beat the tonic arrives on", () => {
    it("hears V⁷ moving to V⁷/IV as a deceptive progression", () => {
      expect(labelsOf(tonicTakingSeventhAfter(0), "Succession")).toContain(
        "V⁷–V⁷/IV deceptive",
      );
    });
  });

  it("hears C major and E major as chromatic mediants", () => {
    expect(labelsOf(chords(I, E), "Succession")).toContain("C–E");
  });

  it("hears three chords a major third apart as a mediant chain", () => {
    expect(labelsOf(chords(I, E, Ab), "Succession")).toContain(
      "Mediant chain C–E–A♭",
    );
  });

  it("hears C major and E minor in no chromatic mediant chain", () => {
    expect(
      labelsOf(chords(I, Eminor, I), "Succession").filter((each) =>
        each.startsWith("Mediant chain"),
      ),
    ).toEqual([]);
  });

  it("hears iii⁶ going to I as a dominant with a substituted sixth", () => {
    expect(labelsOf(chords(I, iii6, I), "Succession")).toContain(
      "V with substituted 6th",
    );
  });
});
