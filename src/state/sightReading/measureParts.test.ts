import { filterMap, groupWhile, last } from "#core/list.ts";
import * as PartFixtures from "#state/partFixtures.ts";
import type { Step } from "#state/score/step.ts";
import type { Adaptation } from "#state/sightReading/exercise.ts";
import * as Measured from "#state/sightReading/measured.ts";
import * as MeasureParts from "#state/sightReading/measureParts.ts";
import * as Part from "#state/sightReading/part.ts";
import * as TopVoice from "#state/sightReading/topVoice.ts";

describe("SightReading.MeasureParts.measured", () => {
  it("measures a run carried on from a shorter one as it measures the run alone", () => {
    expect(
      last(
        measuredFrom(partsOf(PartFixtures.heldNotes), [
          [[], 1, 2],
          [[], 1, 3],
        ]),
      ),
    ).toEqual(measuredFrom(partsOf(PartFixtures.heldNotes), [[[], 1, 3]])[0]);
  });

  it("measures the music as written with the first measure's tied notes counted as struck", () => {
    expect(
      measuredFrom(partsOf(PartFixtures.tiesAndLeaps), [[[], 1, 3]])[0],
    ).toEqual(
      direct(untieFirst(measuresOf(PartFixtures.tiesAndLeaps).slice(1, 4))),
    );
  });

  it("measures music that an adaptation leaves the same as the music without it", () => {
    expect(
      measuredFrom(partsOf(PartFixtures.heldNotes), [
        [[{ kind: "OrnamentsRemoved" }], 0, 3],
      ]),
    ).toEqual(measuredFrom(partsOf(PartFixtures.heldNotes), [[[], 0, 3]]));
  });

  it("follows the top line from the candidate's first measure", () => {
    expect(
      measuredFrom(partsOf(PartFixtures.heldNotes), [
        [[{ kind: "TopVoiceOnly" }], 1, 3],
      ])[0],
    ).toEqual(
      direct(
        topLine(untieFirst(measuresOf(PartFixtures.heldNotes).slice(1, 4))),
      ),
    );
  });
});

function partsOf(steps: readonly Step[]): MeasureParts.MeasureParts {
  return MeasureParts.init(measuresOf(steps));
}

function measuresOf(steps: readonly Step[]): (readonly Step[])[] {
  return groupWhile((a, b) => a.measureIndex === b.measureIndex, steps).map(
    ([first, rest]) => [first, ...rest],
  );
}

/** Measures the runs in turn, each as adaptations and its first and last positions. */
function measuredFrom(
  measureParts: MeasureParts.MeasureParts,
  runs: readonly (readonly [readonly Adaptation[], number, number])[],
): (Measured.Measured | undefined)[] {
  const found: (Measured.Measured | undefined)[] = [];
  let current = measureParts;
  for (const [adaptations, first, lastPosition] of runs) {
    const [result, next] = MeasureParts.measured(
      adaptations,
      first,
      lastPosition,
      current,
    );
    found.push(result);
    current = next;
  }
  return found;
}

function direct(measures: readonly (readonly Step[])[]): Measured.Measured {
  return Measured.ofParts(filterMap(Part.ofSteps, measures));
}

function untieFirst(
  measures: readonly (readonly Step[])[],
): (readonly Step[])[] {
  const [[first, ...later] = [], ...rest] = measures;
  if (first === undefined) return [...measures];
  return [
    [
      {
        ...first,
        notes: first.notes.map((note) => ({
          ...note,
          tiedFromPrevious: false,
        })),
      },
      ...later,
    ],
    ...rest,
  ];
}

/** The top line of the measures, followed from their start, measure by measure. */
function topLine(measures: readonly (readonly Step[])[]): (readonly Step[])[] {
  const line = TopVoice.steps(measures.flat());
  const done: (readonly Step[])[] = [];
  let start = 0;
  for (const steps of measures) {
    done.push(line.slice(start, start + steps.length));
    start += steps.length;
  }
  return done;
}
