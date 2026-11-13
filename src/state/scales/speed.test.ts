import type { Item, Motion, Shape } from "#state/scales/item.ts";
import * as Level from "#state/scales/level.ts";
import * as Speed from "#state/scales/speed.ts";
import type { Letter, Spelling } from "#state/score/key.ts";

const natural = (letter: Letter): Spelling => ({ letter, alteration: 0 });
const sharp = (letter: Letter): Spelling => ({ letter, alteration: 1 });
const flat = (letter: Letter): Spelling => ({ letter, alteration: -1 });

function together(
  motion: Motion,
  shape: Shape,
  left: Spelling,
  right: Spelling,
): Item {
  return {
    shape,
    start: left,
    hands: { kind: "Together", motion, left, right },
    range: { kind: "Octaves", value: 2 },
  };
}

const scale = together(
  "Similar",
  { kind: "Scale", value: { kind: "Major" } },
  natural("C"),
  natural("C"),
);

const contraryScale = together(
  "Contrary",
  { kind: "Scale", value: { kind: "Major" } },
  natural("C"),
  natural("C"),
);

const chromaticContraryAThirdApart = together(
  "Contrary",
  { kind: "Chromatic" },
  sharp("F"),
  sharp("A"),
);

const wholeTone = together(
  "Similar",
  { kind: "WholeTone" },
  natural("C"),
  natural("C"),
);

const arpeggio = together(
  "Similar",
  {
    kind: "Arpeggio",
    tonality: { kind: "Major" },
    inversion: "RootPosition",
  },
  natural("C"),
  natural("C"),
);

const dominantSeventh = together(
  "Similar",
  { kind: "DominantSeventh" },
  natural("C"),
  natural("C"),
);

const diminishedSeventh: Item = {
  shape: { kind: "DiminishedSeventh" },
  start: natural("B"),
  hands: { kind: "OneHand", value: "RightHand" },
  range: { kind: "Octaves", value: 2 },
};

const scaleAThirdApart = together(
  "Similar",
  { kind: "Scale", value: { kind: "Major" } },
  natural("G"),
  natural("B"),
);

const chromaticASixthApart = together(
  "Similar",
  { kind: "Chromatic" },
  flat("E"),
  natural("C"),
);

const scaleInThirds: Item = {
  shape: { kind: "ScaleInThirds" },
  start: natural("G"),
  hands: { kind: "OneHand", value: "RightHand" },
  range: { kind: "Octaves", value: 2 },
};

const scaleInSixths: Item = {
  shape: { kind: "ScaleInSixths" },
  start: natural("C"),
  hands: { kind: "OneHand", value: "LeftHand" },
  range: { kind: "Octaves", value: 2 },
};

type Column = readonly [string, Item, readonly number[]];

function columnTests(firstLevel: number, columns: readonly Column[]) {
  for (const [label, item, speeds] of columns)
    speeds.forEach((speed, index) => {
      it(`${label} at ${Level.name(firstLevel + index)}`, () => {
        expect(
          Math.abs(Speed.notesPerSecond(firstLevel + index, item) - speed),
        ).toBeLessThanOrEqual(0.05);
      });
    });
}

describe("Scales.Speed", () => {
  describe("notesPerSecond comes to the table's speed", () => {
    columnTests(0, [
      ["for scales", scale, [1.8, 2.0, 2.2, 2.7, 3.3, 4.0, 4.8, 5.3, 5.9]],
      [
        "for contrary-motion scales",
        contraryScale,
        [1.8, 2.0, 2.2, 2.7, 3.3, 4.0, 4.8, 5.3, 5.9],
      ],
      [
        "for chromatic contrary-motion scales a third apart",
        chromaticContraryAThirdApart,
        [1.8, 2.0, 2.2, 2.7, 3.3, 4.0, 4.8, 5.3, 5.9],
      ],
      [
        "for whole-tone scales",
        wholeTone,
        [1.8, 2.0, 2.2, 2.7, 3.3, 4.0, 4.8, 5.3, 5.9],
      ],
      [
        "for arpeggios",
        arpeggio,
        [1.7, 1.9, 2.1, 2.4, 2.7, 2.9, 3.3, 3.7, 4.4],
      ],
      [
        "for dominant sevenths",
        dominantSeventh,
        [1.7, 1.9, 2.1, 2.4, 2.7, 2.9, 3.3, 3.7, 4.4],
      ],
      [
        "for diminished sevenths",
        diminishedSeventh,
        [1.7, 1.9, 2.1, 2.4, 2.7, 2.9, 3.3, 3.7, 4.4],
      ],
    ]);
    columnTests(7, [
      ["for scales a third apart", scaleAThirdApart, [4.0, 4.0]],
      ["for chromatic scales a sixth apart", chromaticASixthApart, [4.0, 4.0]],
      ["for scales in thirds", scaleInThirds, [3.1, 3.5]],
    ]);
    columnTests(8, [["for scales in sixths", scaleInSixths, [3.6]]]);
  });

  describe("beatsPerMinute", () => {
    it("counts quarter-note beats at Level 4", () => {
      expect(Speed.beatsPerMinute(4, scale)).toEqual(100);
    });

    it("counts half-note beats at Level 5", () => {
      expect(Speed.beatsPerMinute(5, arpeggio)).toEqual(44);
    });

    it("gives ABRSM's beat for arpeggios at the Initial level", () => {
      expect(Speed.beatsPerMinute(0, arpeggio)).toEqual(52);
    });

    it("gives ABRSM's beat for scales in thirds at Level 8", () => {
      expect(Speed.beatsPerMinute(8, scaleInThirds)).toEqual(52);
    });
  });
});
