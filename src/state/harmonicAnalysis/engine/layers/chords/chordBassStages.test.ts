import { describe, expect, it } from "vitest";
import {
  type BassPart,
  type ChordPart,
  chordBassStages,
} from "#state/harmonicAnalysis/engine/layers/chords/chordBassStages.ts";
import { pathTables } from "#state/harmonicAnalysis/engine/ranking/pathShortfall.ts";
import type { Stage } from "#state/harmonicAnalysis/engine/ranking/pathStage.ts";
import { bestPath } from "#state/harmonicAnalysis/engine/ranking/pathTrace.ts";

const C = 0;
const D = 2;
const E = 4;
const F = 5;
const G = 7;
const C_MAJOR = [C, E, G];
const G_MAJOR = [G, 11, 2];

/** A stage that costs the given amount at every event of its span, and nothing to take up unless given. */
function stage(
  id: string,
  [start, end]: readonly [number, number | undefined],
  { costPerEvent = 0, entryCost = 0, isLeftAnywhere = false } = {},
): Stage {
  return {
    id,
    start,
    end,
    isLeftAnywhere,
    costAt: () => costPerEvent,
    entryCost,
  };
}

function chord(
  id: string,
  span: readonly [number, number | undefined],
  pitchClasses: readonly number[],
  parts: Partial<ChordPart> = {},
): ChordPart {
  return {
    stage: stage(id, span, { entryCost: 1 }),
    pitchClasses,
    ...parts,
  };
}

function bass(
  id: string,
  span: readonly [number, number | undefined],
  pitchClass: number,
  costs: { costPerEvent?: number; entryCost?: number } = {},
): BassPart {
  return {
    stage: stage(id, span, { ...costs, isLeftAnywhere: true }),
    pitchClass,
  };
}

/** Every change of chord costs 2, an event without a bass or a chord costs 10, and the music may be in C major. */
const COSTS = {
  changeCostAt: () => 2,
  basslessCostAt: () => 10,
  chordlessCostAt: () => 10,
  isTonicOrDominantAt: (pitchClass: number) =>
    pitchClass === C || pitchClass === G,
};

/** The readings of the bass the best joint path takes, in order. */
function bassesOnBestPath(
  chords: readonly ChordPart[],
  basses: readonly BassPart[],
  latest: number,
): readonly (string | undefined)[] {
  const { stages, pairs } = chordBassStages(chords, basses, COSTS);
  const tables = pathTables(stages, latest, () => 100);
  return bestPath(tables).map((step) => pairs.get(step.id)?.bassId);
}

/** What the best joint path costs. */
function bestCost(
  chords: readonly ChordPart[],
  basses: readonly BassPart[],
  latest: number,
): number {
  const { stages } = chordBassStages(chords, basses, COSTS);
  const tables = pathTables(stages, latest, () => 100);
  const active = tables.spans.active[latest] ?? [];
  return Math.min(...active.map((state) => tables.forwardAt(latest, state)));
}

describe("chordBassStages", () => {
  describe("when a bass outside the chord is struck where it begins", () => {
    it("hears the chord over a bass that is one of its members", () => {
      const chords = [chord("C", [0, undefined], C_MAJOR)];
      const basses = [
        bass("struck D", [0, undefined], D),
        bass("struck C", [0, undefined], C, { entryCost: 3 }),
      ];
      expect(bassesOnBestPath(chords, basses, 3)).toEqual(["struck C"]);
    });
  });

  describe("when a member is struck in the bass where the chord begins", () => {
    it("hears the chord over it rather than over another member held from before", () => {
      const chords = [chord("C", [1, undefined], C_MAJOR)];
      const basses = [
        bass("held G", [0, undefined], G),
        bass("struck E", [1, undefined], E, { entryCost: 1 }),
      ];
      expect(bassesOnBestPath(chords, basses, 3).at(-1)).toBe("struck E");
    });

    it("hears it over the member held from before where the struck one costs more than a change of chord", () => {
      const chords = [chord("C", [1, undefined], C_MAJOR)];
      const basses = [
        bass("held G", [0, undefined], G),
        bass("struck E", [1, undefined], E, { entryCost: 3 }),
      ];
      expect(bassesOnBestPath(chords, basses, 3).at(-1)).toBe("held G");
    });

    it("prices the held member at one change of chord", () => {
      const costUnder = (struckEntry: number) =>
        bestCost(
          [chord("C", [1, undefined], C_MAJOR)],
          [
            bass("held G", [0, undefined], G),
            bass("struck E", [1, undefined], E, { entryCost: struckEntry }),
          ],
          3,
        );
      expect(costUnder(10) - costUnder(0)).toBe(2);
    });
  });

  describe("when a weaker bass note comes later under the same chord", () => {
    it("keeps the chord, changing only its bass", () => {
      const chords = [
        chord("C", [0, undefined], C_MAJOR),
        chord("C until G", [0, 2], C_MAJOR),
        chord("G", [2, undefined], G_MAJOR),
      ];
      const basses = [
        bass("C", [0, 2], C),
        bass("G", [2, undefined], G, { entryCost: 0.5 }),
      ];
      const { stages, pairs } = chordBassStages(chords, basses, COSTS);
      const tables = pathTables(stages, 3, () => 100);
      expect(
        bestPath(tables).map((step) => pairs.get(step.id)?.chordId),
      ).toEqual(["C", "C"]);
    });
  });

  describe("when a bass outside the chord is struck later within it", () => {
    const costOver = (pitchClass: number) =>
      bestCost(
        [chord("C", [0, undefined], C_MAJOR)],
        [bass("C", [0, 2], C), bass("later", [2, undefined], pitchClass)],
        3,
      );

    it("costs no more than a member would, as a note filling in the chord", () => {
      expect(costOver(F)).toBe(costOver(G));
    });
  });

  describe("when the chord's doubts depend on its bass", () => {
    it("prices them where the chord is heard over that bass", () => {
      const chords = [
        chord("C", [0, undefined], C_MAJOR, {
          bassDoubtCostOf: (each) => (each.pitchClass === G ? 5 : 0),
        }),
      ];
      const basses = [
        bass("G", [0, undefined], G),
        bass("C", [0, undefined], C, { entryCost: 1 }),
      ];
      expect(bassesOnBestPath(chords, basses, 3)).toEqual(["C"]);
    });
  });

  describe("when a six-four is followed by the dominant on its bass", () => {
    it("takes the dominant up for nothing where the path holds that bass under both", () => {
      const costWith = (resolves: boolean) =>
        bestCost(
          [
            chord("C", [0, 2], C_MAJOR),
            chord("G", [2, undefined], G_MAJOR, {
              resolvesSixFour: () => resolves,
            }),
          ],
          [bass("G", [0, undefined], G)],
          3,
        );
      expect(costWith(false) - costWith(true)).toBe(1);
    });
  });

  describe("when the chord after one sets right a doubt about it over its bass", () => {
    const costWith = (givenBack: number) =>
      bestCost(
        [
          chord("C", [0, 2], C_MAJOR, {
            doubtSetRightBy: (bass, next) =>
              bass.pitchClass === C && next.stage.id === "G" ? givenBack : 0,
          }),
          chord("G", [2, undefined], G_MAJOR),
        ],
        [bass("C", [0, 2], C), bass("G", [2, undefined], G)],
        3,
      );

    it("gives the doubt back to the path that takes that chord next", () => {
      expect(costWith(0) - costWith(1.5)).toBe(1.5);
    });
  });

  describe("when a bass held from one chord goes on under another that does not hold it", () => {
    it("costs less when the held note is the tonic, as a pedal is", () => {
      const heldUnder = (pitchClass: number) =>
        bestCost(
          [chord("C", [0, 2], C_MAJOR), chord("G", [2, undefined], G_MAJOR)],
          [bass("held", [0, undefined], pitchClass)],
          3,
        );
      expect(heldUnder(C)).toBeLessThan(heldUnder(E));
    });
  });
});
