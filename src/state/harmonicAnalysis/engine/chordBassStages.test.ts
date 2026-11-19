import { describe, expect, it } from "vitest";
import {
  type BassPart,
  type ChordPart,
  chordBassStages,
} from "#state/harmonicAnalysis/engine/chordBassStages.ts";
import { pathTables } from "#state/harmonicAnalysis/engine/pathShortfall.ts";
import type { Stage } from "#state/harmonicAnalysis/engine/pathStage.ts";
import { bestPath } from "#state/harmonicAnalysis/engine/pathTrace.ts";

const C = 0;
const E = 4;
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
  bassPitchClass: number,
): ChordPart {
  return {
    stage: stage(id, span, { entryCost: 1 }),
    pitchClasses,
    bassPitchClass,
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
  describe("when the chord's root is struck on its first strong beat over a bass held from before", () => {
    it("takes the root as the bass, though the held bass alone would cost less", () => {
      const chords = [chord("C", [0, undefined], C_MAJOR, C)];
      const basses = [
        bass("held E", [0, undefined], E),
        bass("struck C", [0, undefined], C, { entryCost: 1 }),
      ];
      expect(bassesOnBestPath(chords, basses, 3)).toEqual(["struck C"]);
    });
  });

  describe("when a weaker bass note comes later under the same chord", () => {
    it("keeps the chord, heard over its first bass, rather than changing to the chord over the new bass", () => {
      const chords = [
        chord("C", [0, undefined], C_MAJOR, C),
        chord("C until G", [0, 2], C_MAJOR, C),
        chord("C/G", [2, undefined], C_MAJOR, G),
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

  describe("when the chord is heard over a reading of the bass that is not its own", () => {
    it("pairs the chord only with readings of its own bass where it begins", () => {
      const chords = [chord("C/G", [0, undefined], C_MAJOR, G)];
      const basses = [
        bass("held C", [0, undefined], C),
        bass("struck G", [0, undefined], G, { entryCost: 3 }),
      ];
      expect(bassesOnBestPath(chords, basses, 3)).toEqual(["struck G"]);
    });
  });

  describe("when a bass held from one chord goes on under another that does not hold it", () => {
    it("costs less when the held note is the tonic, as a pedal is", () => {
      const heldUnder = (pitchClass: number) =>
        bestCost(
          [
            chord("C", [0, 2], C_MAJOR, pitchClass),
            chord("G", [2, undefined], G_MAJOR, pitchClass),
          ],
          [bass("held", [0, undefined], pitchClass)],
          3,
        );
      expect(heldUnder(C)).toBeLessThan(heldUnder(E));
    });
  });
});
