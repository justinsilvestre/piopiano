import { describe, expect, it } from "vitest";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type {
  ChordHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isBuiltOnDecorations } from "#state/harmonicAnalysis/engine/layers/chordsBehind/builtOnDecorations.ts";
import type {
  TestEvent,
  TestNote,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import type { Quality } from "#state/harmonicAnalysis/patterns/chord.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

const right = (name: string, length: number): TestNote => ({ name, length });
const left = (name: string, length: number): TestNote => ({
  name,
  length,
  hand: "LeftHand",
});

/** F major held under a melody that climbs from C to D through the given note, then returns to C. */
const climbingThrough = (passing: string): readonly TestEvent[] => [
  { at: 0, notes: [left("F3", 1), right("A4", 1), right("C5", 0.25)] },
  { at: 0.25, notes: [right(passing, 0.25)] },
  { at: 0.5, notes: [right("D5", 0.25)] },
  { at: 0.75, notes: [right("C5", 0.25)] },
];

/**
 * Whether a copy of the F chord the engine hears, with the quality given and every note taken as a member, counts as built on decorations once the passage has been heard,
 * among the live chords the engine hears, or among none where asked.
 */
function isFChordBuiltOnDecorations(
  events: readonly TestEvent[],
  quality: Quality,
  { amongNone = false }: Readonly<{ amongNone?: boolean }> = {},
): boolean {
  const snapshot = snapshotsOf(events).at(-1) as Snapshot;
  const found = snapshot.hypotheses.get("chord:0:F") as ChordHypothesis;
  const companion: ChordHypothesis = {
    ...found,
    id: "behind:test:0",
    chord: chord("F", quality),
    memberIds: snapshot.heard.notes.map((each) => each.id),
  };
  const chords = [...snapshot.hypotheses.values()].filter(
    (each: Hypothesis): each is ChordHypothesis => each.kind === "Chord",
  );
  return isBuiltOnDecorations(snapshot.heard, companion, {
    hypotheses: snapshot.hypotheses,
    chords: () => (amongNone ? [] : chords),
  });
}

describe("isBuiltOnDecorations", () => {
  describe("with a chromatic passing tone between C and D over F major", () => {
    it("holds for the augmented triad the passing tone would make", () => {
      expect(
        isFChordBuiltOnDecorations(climbingThrough("C#5"), "Augmented"),
      ).toBe(true);
    });

    it("does not hold where no chord on its root without the passing tone is heard", () => {
      expect(
        isFChordBuiltOnDecorations(climbingThrough("C#5"), "Augmented", {
          amongNone: true,
        }),
      ).toBe(false);
    });

    it("does not hold for the major triad, which has no ornamental member", () => {
      expect(isFChordBuiltOnDecorations(climbingThrough("C#5"), "Major")).toBe(
        false,
      );
    });
  });

  describe("with the augmented fifth struck in the bass as well", () => {
    const events: readonly TestEvent[] = [
      ...climbingThrough("C#5"),
      { at: 1, notes: [left("C#3", 1), right("A4", 1), right("F5", 1)] },
    ];

    it("does not hold, since that note is no passing or neighbour tone", () => {
      expect(isFChordBuiltOnDecorations(events, "Augmented")).toBe(false);
    });
  });
});
