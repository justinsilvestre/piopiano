import { describe, expect, it } from "vitest";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  type CadenceHypothesis,
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isCadenceOnChordBehind } from "#state/harmonicAnalysis/engine/layers/cadences/cadenceOnChordBehind.ts";
import type {
  TestEvent,
  TestNote,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

const right = (name: string, length: number): TestNote => ({ name, length });
const left = (name: string, length: number): TestNote => ({
  name,
  length,
  hand: "LeftHand",
});

/** A chord of the given notes, the first in the left hand, struck at the given time for a half note. */
const struck = (
  at: number,
  [bass, ...upper]: readonly string[],
): TestEvent => ({
  at,
  notes: [
    left(bass as string, 1 / 2),
    ...upper.map((name) => right(name, 1 / 2)),
  ],
});

/**
 * I, IV, I and V⁷ in C major over three measures, then I held for a measure, its root above falling to the tonic's seventh B♭ on the third beat,
 * then F major.
 */
const tonicTakingSeventhLater: readonly TestEvent[] = [
  struck(0, ["C3", "E4", "G4", "C5"]),
  struck(1 / 2, ["F2", "F4", "A4", "C5"]),
  struck(1, ["C3", "E4", "G4", "C5"]),
  struck(3 / 2, ["F2", "F4", "A4", "C5"]),
  struck(2, ["C3", "E4", "G4", "C5"]),
  struck(5 / 2, ["G2", "B3", "D4", "F4"]),
  {
    at: 3,
    notes: [left("C3", 1), right("E4", 1), right("G4", 1), right("C5", 1 / 2)],
  },
  { at: 7 / 2, notes: [right("Bb4", 1 / 2)] },
  struck(4, ["F2", "F4", "A4", "C5"]),
];

function perfectCadenceAtEnd(events: readonly TestEvent[]): Readonly<{
  snapshot: Snapshot;
  cadence: CadenceHypothesis | undefined;
}> {
  const snapshot = snapshotsOf(events).at(-1) as Snapshot;
  const cadence = [...snapshot.hypotheses.values()].find(
    (each): each is CadenceHypothesis =>
      each.kind === "Cadence" &&
      isLive(each) &&
      each.label === "Perfect authentic cadence in C major" &&
      each.start === 6,
  );
  return { snapshot, cadence };
}

describe("isCadenceOnChordBehind", () => {
  describe("for a PAC on a tonic that takes its seventh after the beat it arrives on", () => {
    it("leaves the cadence free to end a phrase", () => {
      const { snapshot, cadence } = perfectCadenceAtEnd(
        tonicTakingSeventhLater,
      );
      expect(
        cadence !== undefined &&
          !isCadenceOnChordBehind(snapshot.hypotheses, cadence),
      ).toBe(true);
    });

    it("makes the cadence most likely", () => {
      const { snapshot, cadence } = perfectCadenceAtEnd(
        tonicTakingSeventhLater,
      );
      expect(snapshot.likelihoods.get(cadence?.id ?? "")).toBe(1);
    });
  });

  describe("for an authentic cadence", () => {
    it("holds when the goal is on a chord behind", () => {
      const { hypotheses, cadence } = cadenceOn([
        ["V", false],
        ["I", true],
      ]);
      expect(isCadenceOnChordBehind(hypotheses, cadence)).toBe(true);
    });

    it("holds when every approach is on a chord behind", () => {
      const { hypotheses, cadence } = cadenceOn([
        ["V6", true],
        ["V65", true],
        ["I", false],
      ]);
      expect(isCadenceOnChordBehind(hypotheses, cadence)).toBe(true);
    });

    it("does not hold when a ranked approach and a ranked goal stand beside an approach behind", () => {
      const { hypotheses, cadence } = cadenceOn([
        ["V6", false],
        ["V65", true],
        ["I", false],
      ]);
      expect(isCadenceOnChordBehind(hypotheses, cadence)).toBe(false);
    });
  });
});

/** A chord, ranked or offered behind another, and a numeral over it, with only the fields the rule reads. */
function numeralOver(id: string, isBehind: boolean): readonly Hypothesis[] {
  const chord = {
    kind: "Chord",
    id: `chord:${id}`,
    restsOn: [],
    behind: isBehind
      ? {
          rule: "setAsideAsManyNotes",
          reasons: [{ rule: "setAsideAsManyNotes" }],
        }
      : undefined,
  };
  const numeral = {
    kind: "Numeral",
    id,
    chordId: chord.id,
    restsOn: [chord.id],
  };
  return [chord, numeral] as unknown as readonly Hypothesis[];
}

/** A cadence on the numerals named, each over a chord behind or not, its goal last. */
function cadenceOn(grounds: readonly (readonly [string, boolean])[]): Readonly<{
  hypotheses: ReadonlyMap<string, Hypothesis>;
  cadence: CadenceHypothesis;
}> {
  const hypotheses = new Map(
    grounds
      .flatMap(([id, isBehind]) => numeralOver(id, isBehind))
      .map((each) => [each.id, each] as const),
  );
  const cadence = {
    kind: "Cadence",
    id: "cadence",
    restsOn: grounds.map(([id]) => id),
  } as unknown as CadenceHypothesis;
  return { hypotheses, cadence };
}
