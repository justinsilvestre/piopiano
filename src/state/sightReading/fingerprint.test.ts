import { idiv } from "#core/basics.ts";
import { map2 } from "#core/list.ts";
import { note, step } from "#state/fixtures.ts";
import type { Step } from "#state/score/step.ts";
import * as Fingerprint from "#state/sightReading/fingerprint.ts";

describe("SightReading.Fingerprint", () => {
  describe("ofRun", () => {
    it("gives the same number for the same music in another key", () => {
      expect(printOf([67, 69, 71, 72, 74, 72, 71, 69])).toEqual(
        printOf([60, 62, 64, 65, 67, 65, 64, 62]),
      );
    });

    it("gives another number for other music", () => {
      expect(printOf([60, 62, 64, 65, 67, 65, 64, 60])).not.toEqual(
        printOf([60, 62, 64, 65, 67, 65, 64, 62]),
      );
    });

    it("gives 0 for music with no notes", () => {
      expect(Fingerprint.ofRun([Fingerprint.ofMeasure([])])).toEqual(0);
    });
  });

  describe("measurePrint", () => {
    it("gives numbers that differ only for the measure whose music differs", () => {
      expect(
        map2(
          (a, b) => a === b,
          measurePrintsOf([60, 62, 64, 65, 67, 65, 64, 62]),
          measurePrintsOf([60, 62, 64, 65, 67, 65, 64, 60]),
        ),
      ).toEqual([true, false]);
    });
  });
});

function printOf(midis: readonly number[]): number {
  return Fingerprint.ofRun(measures(midis).map(Fingerprint.ofMeasure));
}

function measurePrintsOf(midis: readonly number[]): number[] {
  return measures(midis).map((each) =>
    Fingerprint.measurePrint(midis[0] ?? 0, Fingerprint.ofMeasure(each)),
  );
}

/** Quarter notes in the right hand, four to a measure. */
function measures(midis: readonly number[]): Step[][] {
  const grouped: Step[][] = [];
  midis.forEach((midi, position) => {
    const each = {
      ...step(position, position * 0.25, [note("RightHand", midi)]),
      measureStart: idiv(position, 4),
    };
    const current = grouped[grouped.length - 1];
    if (current?.[0]?.measureStart === each.measureStart) current.push(each);
    else grouped.push([each]);
  });
  return grouped;
}
