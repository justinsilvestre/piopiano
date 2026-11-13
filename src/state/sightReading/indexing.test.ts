import type { Bar } from "#state/measureFixtures.ts";
import { chords, measuresOf, stepsOf } from "#state/measureFixtures.ts";
import * as Analysis from "#state/sightReading/analysis.ts";
import * as Indexing from "#state/sightReading/indexing.ts";
import * as PieceIndex from "#state/sightReading/pieceIndex.ts";

function finish(indexing: Indexing.Indexing): PieceIndex.PieceIndex {
  let current = indexing;
  for (;;) {
    const progress = Indexing.continue_(current);
    if (progress.kind === "Finished") return progress.value;
    current = progress.value;
  }
}

/**
 * A piece long enough to take several turns to fit, of running quarter notes in C over a held bass note.
 */
const bars: readonly Bar[] = Array.from({ length: 64 }, () =>
  chords([
    [[0, 1], [64], [48]],
    [[1, 1], [65], [48]],
    [[2, 1], [67], [48]],
    [[3, 1], [65], [48]],
  ]),
);

const measures = measuresOf(bars);

const steps = stepsOf(bars);

describe("SightReading.Indexing", () => {
  it("gives the same index as working it out at once", () => {
    expect(finish(Indexing.begin("piece", measures, steps))).toEqual(
      PieceIndex.ofAnalysis(Analysis.analyse("piece", measures, steps)),
    );
  });

  it("names the piece it is indexing", () => {
    expect(
      Indexing.pieceIdOf(Indexing.begin("piece", measures, steps)),
    ).toEqual("piece");
  });
});
