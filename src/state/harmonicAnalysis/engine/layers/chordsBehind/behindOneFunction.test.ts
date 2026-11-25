import { describe, expect, it } from "vitest";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  type ChordHypothesis,
  isLive,
  restsOnChordBehind,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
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

/** I and V in C major, a half measure each, to set the key, then the given passage from the second measure on. */
const inC = (...events: readonly TestEvent[]): readonly TestEvent[] => [
  struck(0, 0.5, ["C3", "E4", "G4", "C5"]),
  struck(0.5, 0.5, ["G2", "D4", "G4", "B4"]),
  ...events,
];

/** The chords offered at the end of the passage over the event given, preferred or not, by chord. */
function chordsOver(events: readonly TestEvent[], event: number) {
  const snapshot = snapshotsOf(events).at(-1) as Snapshot;
  const chords = [...snapshot.hypotheses.values()].filter(
    (each): each is ChordHypothesis =>
      each.kind === "Chord" &&
      isLive(each) &&
      each.start <= event &&
      (each.end === undefined || event < each.end),
  );
  const likelihoodOf = (name: string) =>
    Math.max(
      0,
      ...chords
        .filter((each) => chordId(each.chord) === name)
        .map((each) => snapshot.likelihoods.get(each.id) ?? 0),
    );
  return { snapshot, chords, likelihoodOf };
}

/** Kostka, Payne & Almén, Example 8-13: F and A over F after I, which may be IV or ii⁶, then V and I. */
const fourOrTwoSix = inC(
  struck(1, 0.5, ["F3", "F4", "A4"]),
  struck(1.5, 0.5, ["G2", "D4", "G4", "B4"]),
  struck(2, 1, ["C3", "E4", "G4", "C5"]),
);

describe("behindOneFunction", () => {
  describe("over F and A after I in C major", () => {
    it("keeps the F-major triad preferred", () => {
      expect(chordsOver(fourOrTwoSix, 2).likelihoodOf("F")).toBe(1);
    });

    it("offers ii⁶ behind IV, half as likely", () => {
      expect(chordsOver(fourOrTwoSix, 2).likelihoodOf("Dm")).toBe(0.5);
    });

    it("leaves the chords preferred as they were", () => {
      const { snapshot } = chordsOver(fourOrTwoSix, 2);
      expect(snapshot.rankings.Chord?.best.map((each) => each.id)).toEqual([
        "chord:0-1:C",
        "chord:1:G",
        "chord:2:F",
        "chord:3:G",
        "chord:4:C",
      ]);
    });

    it("gives ii⁶ a numeral in the key", () => {
      const { snapshot } = chordsOver(fourOrTwoSix, 2);
      const numerals = [...snapshot.hypotheses.values()].flatMap((each) =>
        each.kind === "Numeral" && each.chordId.startsWith("behind:")
          ? [each.numeral.text]
          : [],
      );
      expect(numerals).toContain("ii⁶");
    });
  });

  it("ends ii⁶ where the C that only IV has is heard", () => {
    const events = inC(
      struck(1, 0.25, ["F3", "F4", "A4"]),
      { at: 1.25, notes: [right("C5", 0.25)] },
      struck(1.5, 0.5, ["G2", "D4", "G4", "B4"]),
    );
    const { snapshot } = chordsOver(events, 2);
    const offered = [...snapshot.hypotheses.values()].find(
      (each) => each.kind === "Chord" && each.behind !== undefined,
    );
    expect(offered?.end).toBe(3);
  });

  /** Kostka, Payne & Almén, Example 8-14: a rootless I⁶, E and G over E, after V. */
  const rootlessTonic = inC(
    struck(1, 0.5, ["E3", "E4", "G4"]),
    struck(1.5, 0.5, ["G2", "D4", "G4", "B4"]),
  );

  it("offers both I⁶ and iii over E and G after V", () => {
    const { likelihoodOf } = chordsOver(rootlessTonic, 2);
    expect([likelihoodOf("C"), likelihoodOf("Em")].sort()).toEqual([0.5, 1]);
  });

  /** B and D over B after I and IV, which may be V⁶ or vii°, then I. */
  const dominantOrLeadingTone: readonly TestEvent[] = [
    struck(0, 0.5, ["C3", "E4", "G4", "C5"]),
    struck(0.5, 0.5, ["F2", "A4", "C5", "F5"]),
    struck(1, 0.5, ["B2", "B3", "D4"]),
    struck(1.5, 0.5, ["C3", "C4", "E4"]),
  ];

  it("offers both V⁶ and vii° over B and D", () => {
    const { likelihoodOf } = chordsOver(dominantOrLeadingTone, 2);
    expect([likelihoodOf("G"), likelihoodOf("B°")].sort()).toEqual([0.5, 1]);
  });

  /** Four measures in C major, I and IV, V and I, I and IV, then B and D over B, which may be V⁶ or vii°, going to I. */
  const phraseToLeadingTone: readonly TestEvent[] = [
    struck(0, 0.5, ["C3", "E4", "G4", "C5"]),
    struck(0.5, 0.5, ["F2", "A4", "C5", "F5"]),
    struck(1, 0.5, ["G2", "D4", "G4", "B4"]),
    struck(1.5, 0.5, ["C3", "E4", "G4", "C5"]),
    struck(2, 0.5, ["C3", "E4", "G4", "C5"]),
    struck(2.5, 0.5, ["F2", "A4", "C5", "F5"]),
    struck(3, 0.5, ["B2", "B3", "D4"]),
    struck(3.5, 0.5, ["C3", "C4", "E4", "C5"]),
    struck(4, 1, ["C3", "E4", "G4", "C5"]),
  ];

  describe("at a cadence on a V⁶ offered behind vii°", () => {
    const cadencesBehind = () => {
      const snapshot = snapshotsOf(phraseToLeadingTone).at(-1) as Snapshot;
      const hypotheses = [...snapshot.hypotheses.values()];
      const ids = hypotheses.flatMap((each) =>
        each.kind === "Cadence" &&
        isLive(each) &&
        restsOnChordBehind(snapshot.hypotheses, each)
          ? [each.id]
          : [],
      );
      const ending = hypotheses.flatMap((each) =>
        (each.kind === "Phrase" || each.kind === "CadencedGroup") &&
        isLive(each)
          ? each.cadenceIds.filter((id) => ids.includes(id))
          : [],
      );
      return { ids, ending };
    };

    it("names the cadence", () => {
      expect(cadencesBehind().ids.length).toBeGreaterThan(0);
    });

    it("ends no phrase with it", () => {
      expect(cadencesBehind().ending).toEqual([]);
    });
  });

  /** Whether a chord of the given name is offered behind another by this rule over the event. */
  const isOfferedBehindOver = (
    events: readonly TestEvent[],
    event: number,
    name: string,
  ) =>
    chordsOver(events, event).chords.some(
      (each) =>
        chordId(each.chord) === name &&
        each.behind?.reasons.some((reason) => reason.rule === "oneFunction"),
    );

  /** I, IV and V in C major, a half measure each, then the given passage from the second measure on, then V. */
  const afterCadenceInC = (...events: readonly TestEvent[]) => [
    struck(0, 0.5, ["C3", "E4", "G4", "C5"]),
    struck(0.5, 0.5, ["F2", "A4", "C5", "F5"]),
    struck(1, 1, ["G2", "D4", "G4", "B4"]),
    ...events,
    struck(2.5, 0.5, ["G2", "D4", "G4", "B4"]),
  ];

  it("offers no vi⁶ behind I over C and E alone after I, IV and V", () => {
    const events = afterCadenceInC(struck(2, 0.5, ["C3", "C4", "E4"]));
    expect(isOfferedBehindOver(events, 3, "Am")).toBe(false);
  });

  /** A and C over A after I, which may be IV⁶ or vi, of different functions. */
  const subdominantOrSubmediant = inC(
    struck(1, 0.5, ["A2", "A3", "C4"]),
    struck(1.5, 0.5, ["G2", "D4", "G4", "B4"]),
  );

  it("offers nothing behind a chord whose partner a third away has another function", () => {
    const { chords } = chordsOver(subdominantOrSubmediant, 2);
    expect(chords.some((each) => each.behind !== undefined)).toBe(false);
  });
});
