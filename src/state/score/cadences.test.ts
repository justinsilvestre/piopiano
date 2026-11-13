import { range } from "#core/basics.ts";
import {
  type Bar,
  chords,
  measuresOf,
  stepsOf,
} from "#state/measureFixtures.ts";
import type { Cadence } from "#state/score/cadences.ts";
import * as Cadences from "#state/score/cadences.ts";
import * as Key from "#state/score/key.ts";
import * as Outline from "#state/score/outline.ts";

describe("Cadences.find", () => {
  it("finds the tonic chord arriving after the dominant chord in the fourth bar", () => {
    expect(find(closingPhrase).map((cadence) => cadence.measure)).toEqual([3]);
  });

  it("finds the cadence in the key the music is in", () => {
    expect(find(closingPhrase).map((cadence) => Key.name(cadence.key))).toEqual(
      ["C major"],
    );
  });

  it("ignores the tonic chord arriving after another chord", () => {
    expect(find([...closingPhrase.slice(0, 2), subdominant, tonic])).toEqual(
      [],
    );
  });

  it("ignores a cadence with too few signs of closing", () => {
    expect(
      find([
        ...closingPhrase.slice(0, 3),
        busyTonic,
        ...range(1, 4).map(() => busyTonic),
      ]),
    ).toEqual([]);
  });
});

function find(bars: readonly Bar[]): Cadence[] {
  return Cadences.find(Outline.build(measuresOf(bars), stepsOf(bars)));
}

const tonic: Bar = chords([[[0, 4], [64, 67, 72], [48]]]);

const subdominant: Bar = chords([[[0, 4], [65, 69, 72], [53]]]);

/** Four bars in C major: tonic, subdominant, dominant, tonic. */
const closingPhrase: readonly Bar[] = [
  tonic,
  subdominant,
  chords([
    [[0, 2], [65, 71, 74], [43]],
    [[2, 2], [62, 67, 71], [43]],
  ]),
  tonic,
];

/** A tonic chord whose melody, a third above the tonic, moves on at once over a moving bass. */
const busyTonic: Bar = chords([
  [[0, 1], [67, 76], [48]],
  [[1, 1], [77], [50]],
  [[2, 1], [79], [52]],
  [[3, 1], [77], [53]],
]);
