import { describe, expect, it } from "vitest";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type {
  TestEvent,
  TestNote,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { chordId } from "#state/harmonicAnalysis/patterns/chord.ts";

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

/** I in C major, then A and C for a beat with the given note in the melody halfway, then V⁷ and I. */
const overAAndC = (melody: string): readonly TestEvent[] => [
  struck(0, 0.5, ["C3", "E4", "G4", "C5"]),
  { at: 0.5, notes: [left("A2", 0.5), right("C5", 0.25)] },
  { at: 0.75, notes: [right(melody, 0.25)] },
  struck(1, 0.5, ["G2", "D4", "F4", "B4"]),
  struck(1.5, 0.5, ["C3", "E4", "G4", "C5"]),
];

/** The chords offered behind others at the end of the passage from the event given, by chord and by the rule that offers them. */
function chordsBehind(
  events: readonly TestEvent[],
  event: number,
  name: string,
  rule = "setAside",
): readonly ChordHypothesis[] {
  const snapshot = snapshotsOf(events).at(-1) as Snapshot;
  return [...snapshot.hypotheses.values()].filter(
    (each): each is ChordHypothesis =>
      each.kind === "Chord" &&
      each.start === event &&
      chordId(each.chord) === name &&
      each.behind?.rule === rule,
  );
}

function likelihoodBehind(
  events: readonly TestEvent[],
  event: number,
  name: string,
): number {
  const snapshot = snapshotsOf(events).at(-1) as Snapshot;
  const [chord] = chordsBehind(events, event, name);
  return chord === undefined ? 0 : (snapshot.likelihoods.get(chord.id) ?? 0);
}

describe("behindSetAside", () => {
  describe("over A and C, where E follows and the ranking sets F aside for Am", () => {
    it("offers F behind Am, half as likely", () => {
      expect(likelihoodBehind(overAAndC("E5"), 1, "F")).toBe(0.5);
    });

    it("ends F where its own span ends", () => {
      expect(chordsBehind(overAAndC("E5"), 1, "F")[0]?.end).toBe(2);
    });
  });

  describe("over A and C, where F follows and the ranking sets Am aside for F", () => {
    it("offers Am behind F, half as likely", () => {
      expect(likelihoodBehind(overAAndC("F5"), 1, "Am")).toBe(0.5);
    });
  });

  describe("over a bass outside the chord set aside", () => {
    it("offers nothing", () => {
      const deceptive: readonly TestEvent[] = [
        struck(0, 0.5, ["C3", "E4", "C5"]),
        struck(0.5, 0.5, ["G2", "D4", "B4"]),
        struck(1, 0.5, ["A2", "E4", "C5"]),
      ];
      expect(chordsBehind(deceptive, 2, "C")).toHaveLength(0);
    });
  });

  describe("where another rule already offers the chord set aside", () => {
    it("gives way to it", () => {
      const overEAndG: readonly TestEvent[] = [
        struck(0, 0.5, ["C3", "E4", "G4", "C5"]),
        struck(0.5, 0.25, ["E3", "G4"]),
        struck(0.75, 0.25, ["E3", "B4"]),
        struck(1, 0.5, ["F3", "A4", "C5"]),
        struck(1.5, 0.5, ["G2", "D4", "F4", "B4"]),
        struck(2, 0.5, ["C3", "E4", "G4", "C5"]),
      ];
      expect(chordsBehind(overEAndG, 1, "C")).toHaveLength(0);
    });
  });

  describe("over C, E and G, where A sounds with them for the first half beat only", () => {
    const sixthBelow: readonly TestEvent[] = [
      struck(0, 0.5, ["C3", "E4", "G4", "C5"]),
      {
        at: 0.5,
        notes: [
          left("C3", 1),
          right("E4", 1),
          right("G4", 1),
          right("A4", 0.25),
        ],
      },
      { at: 0.75, notes: [right("C5", 0.75)] },
      struck(1.5, 0.5, ["G2", "D4", "F4", "B4"]),
      struck(2, 0.5, ["C3", "E4", "G4", "C5"]),
    ];

    it("ends Am⁷ behind C where its root stops sounding", () => {
      expect(
        chordsBehind(sixthBelow, 1, "Am7").map((each) => each.end),
      ).toEqual([2]);
    });
  });

  describe("over C, E and G, where A sounds with them only after the first eighth", () => {
    const sixthLater: readonly TestEvent[] = [
      struck(0, 0.5, ["C3", "E4", "G4", "C5"]),
      {
        at: 0.5,
        notes: [
          left("C3", 1),
          right("E4", 1),
          right("G4", 1),
          right("G5", 0.125),
        ],
      },
      { at: 0.625, notes: [right("A5", 0.25)] },
      { at: 0.875, notes: [right("G5", 0.125)] },
      { at: 1, notes: [right("C5", 0.5)] },
      struck(1.5, 0.5, ["G2", "D4", "F4", "B4"]),
      struck(2, 0.5, ["C3", "E4", "G4", "C5"]),
    ];

    it("keeps Am⁷ behind C from its start until its root stops sounding", () => {
      expect(
        chordsBehind(sixthLater, 1, "Am7").map((each) => each.end),
      ).toEqual([3]);
    });
  });
});
