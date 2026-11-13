import { equals } from "#core/equals.ts";
import { unique, uniqueBy } from "#core/list.ts";
import type {
  Hands,
  Inversion,
  Item as ItemType,
  MinorForm,
  Motion,
  Range,
  Shape,
  Tonality,
} from "#state/scales/item.ts";
import * as Item from "#state/scales/item.ts";
import * as Kind from "#state/scales/kind.ts";
import * as Level from "#state/scales/level.ts";
import * as Requirements from "#state/scales/requirements.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Letter, Spelling } from "#state/score/key.ts";

const allKinds: readonly Kind.Kind[] = [
  "ScaleOneHand",
  "ContraryMotionScale",
  "ArpeggioOneHand",
  "ScaleHandsTogether",
  "ChromaticScale",
  "ChromaticContraryMotionScale",
  "ArpeggioHandsTogether",
  "HarmonicMinorScale",
  "ChromaticScaleHandsTogether",
  "DiminishedSeventh",
  "DominantSeventh",
  "MelodicMinorScale",
  "ScalesAThirdApart",
  "ScaleInThirds",
  "ArpeggioFirstInversion",
  "ScalesASixthApart",
  "ScaleInSixths",
  "ChromaticScaleASixthApart",
  "WholeToneScale",
  "ArpeggioSecondInversion",
];

const major: Tonality = { kind: "Major" };
const minor = (value: MinorForm): Tonality => ({ kind: "Minor", value });
const scale = (value: Tonality): Shape => ({ kind: "Scale", value });
const arpeggio = (tonality: Tonality, inversion: Inversion): Shape => ({
  kind: "Arpeggio",
  tonality,
  inversion,
});
const chromatic: Shape = { kind: "Chromatic" };
const octaves = (value: number): Range => ({ kind: "Octaves", value });
const fifth: Range = { kind: "Fifth" };

function item(
  shape: Shape,
  start: Spelling,
  hands: Hands,
  range: Range,
): ItemType {
  return { shape, start, hands, range };
}

function oneHand(
  shape: Shape,
  start: Spelling,
  hand: Hand,
  range: Range,
): ItemType {
  return item(shape, start, { kind: "OneHand", value: hand }, range);
}

function together(
  motion: Motion,
  shape: Shape,
  left: Spelling,
  right: Spelling,
  range: Range,
): ItemType {
  return item(shape, left, { kind: "Together", motion, left, right }, range);
}

const natural = (letter: Letter): Spelling => ({ letter, alteration: 0 });
const sharp = (letter: Letter): Spelling => ({ letter, alteration: 1 });
const flat = (letter: Letter): Spelling => ({ letter, alteration: -1 });

const allItems: ItemType[] = unique(Level.all.flatMap(Requirements.forLevel));

function idsAt(level: number): string[] {
  return Requirements.forLevel(level).map(Item.id);
}

function kindCounts(level: number): (readonly [Kind.Kind, number])[] {
  return allKinds
    .map(
      (kind) =>
        [
          kind,
          Requirements.forLevel(level).filter((each) =>
            Item.kinds(each).includes(kind),
          ).length,
        ] as const,
    )
    .filter(([, count]) => count > 0);
}

function firstLevelOf(kind: Kind.Kind): number | undefined {
  return Level.all.find((level) =>
    Requirements.forLevel(level).some((each) =>
      Item.kinds(each).includes(kind),
    ),
  );
}

const expectedCounts: readonly (readonly [
  number,
  readonly (readonly [Kind.Kind, number])[],
])[] = [
  [
    0,
    [
      ["ScaleOneHand", 4],
      ["ContraryMotionScale", 1],
      ["ArpeggioOneHand", 4],
    ],
  ],
  [
    1,
    [
      ["ScaleOneHand", 8],
      ["ContraryMotionScale", 1],
      ["ArpeggioOneHand", 4],
      ["ScaleHandsTogether", 1],
    ],
  ],
  [
    2,
    [
      ["ScaleOneHand", 8],
      ["ContraryMotionScale", 1],
      ["ArpeggioOneHand", 8],
      ["ScaleHandsTogether", 4],
      ["ChromaticScale", 2],
    ],
  ],
  [
    3,
    [
      ["ScaleOneHand", 8],
      ["ContraryMotionScale", 1],
      ["ArpeggioOneHand", 8],
      ["ScaleHandsTogether", 4],
      ["ChromaticContraryMotionScale", 1],
      ["ArpeggioHandsTogether", 4],
      ["HarmonicMinorScale", 6],
    ],
  ],
  [
    4,
    [
      ["ScaleOneHand", 10],
      ["ContraryMotionScale", 2],
      ["ArpeggioOneHand", 10],
      ["ScaleHandsTogether", 4],
      ["ArpeggioHandsTogether", 4],
      ["HarmonicMinorScale", 7],
      ["ChromaticScaleHandsTogether", 1],
    ],
  ],
  [
    5,
    [
      ["ScaleOneHand", 4],
      ["ContraryMotionScale", 2],
      ["ScaleHandsTogether", 10],
      ["ChromaticContraryMotionScale", 1],
      ["ArpeggioHandsTogether", 12],
      ["HarmonicMinorScale", 8],
      ["DiminishedSeventh", 2],
    ],
  ],
  [
    6,
    [
      ["ContraryMotionScale", 8],
      ["ScaleHandsTogether", 12],
      ["ArpeggioHandsTogether", 8],
      ["HarmonicMinorScale", 8],
      ["ChromaticScaleHandsTogether", 2],
      ["DiminishedSeventh", 2],
      ["DominantSeventh", 4],
      ["MelodicMinorScale", 4],
    ],
  ],
  [
    7,
    [
      ["ContraryMotionScale", 8],
      ["ScaleHandsTogether", 12],
      ["ChromaticContraryMotionScale", 1],
      ["HarmonicMinorScale", 12],
      ["DiminishedSeventh", 2],
      ["DominantSeventh", 4],
      ["MelodicMinorScale", 4],
      ["ScalesAThirdApart", 8],
      ["ScaleInThirds", 2],
      ["ArpeggioFirstInversion", 8],
    ],
  ],
  [
    8,
    [
      ["ContraryMotionScale", 8],
      ["ScaleHandsTogether", 12],
      ["HarmonicMinorScale", 12],
      ["DiminishedSeventh", 2],
      ["DominantSeventh", 4],
      ["MelodicMinorScale", 4],
      ["ScaleInThirds", 2],
      ["ScalesASixthApart", 8],
      ["ScaleInSixths", 2],
      ["ChromaticScaleASixthApart", 1],
      ["WholeToneScale", 2],
      ["ArpeggioSecondInversion", 8],
    ],
  ],
];

const expectedFirstLevels: readonly (readonly [Kind.Kind, number])[] = [
  ["ScaleOneHand", 0],
  ["ContraryMotionScale", 0],
  ["ArpeggioOneHand", 0],
  ["ScaleHandsTogether", 1],
  ["ChromaticScale", 2],
  ["ChromaticContraryMotionScale", 3],
  ["ArpeggioHandsTogether", 3],
  ["HarmonicMinorScale", 3],
  ["ChromaticScaleHandsTogether", 4],
  ["DiminishedSeventh", 5],
  ["DominantSeventh", 6],
  ["MelodicMinorScale", 6],
  ["ScalesAThirdApart", 7],
  ["ScaleInThirds", 7],
  ["ArpeggioFirstInversion", 7],
  ["ScalesASixthApart", 8],
  ["ScaleInSixths", 8],
  ["ChromaticScaleASixthApart", 8],
  ["WholeToneScale", 8],
  ["ArpeggioSecondInversion", 8],
];

const cells: readonly (readonly [string, number, ItemType])[] = [
  [
    "the D minor scale with the left hand, in the natural form",
    0,
    oneHand(scale(minor("Natural")), natural("D"), "LeftHand", octaves(1)),
  ],
  [
    "the C major contrary-motion scale over a fifth",
    0,
    together("Contrary", scale(major), natural("C"), natural("C"), fifth),
  ],
  [
    "the D minor arpeggio with the right hand over a fifth",
    0,
    oneHand(
      arpeggio(minor("Natural"), "RootPosition"),
      natural("D"),
      "RightHand",
      fifth,
    ),
  ],
  [
    "the F major scale with the left hand",
    1,
    oneHand(scale(major), natural("F"), "LeftHand", octaves(2)),
  ],
  [
    "the C major scale with hands together",
    1,
    together("Similar", scale(major), natural("C"), natural("C"), octaves(1)),
  ],
  [
    "the C major contrary-motion scale over an octave",
    1,
    together("Contrary", scale(major), natural("C"), natural("C"), octaves(1)),
  ],
  [
    "the A minor arpeggio with the left hand",
    1,
    oneHand(
      arpeggio(minor("Natural"), "RootPosition"),
      natural("A"),
      "LeftHand",
      octaves(1),
    ),
  ],
  [
    "the D minor scale with hands together, in the natural form",
    2,
    together(
      "Similar",
      scale(minor("Natural")),
      natural("D"),
      natural("D"),
      octaves(2),
    ),
  ],
  [
    "the chromatic scale from D with the left hand",
    2,
    oneHand(chromatic, natural("D"), "LeftHand", octaves(1)),
  ],
  [
    "the E minor arpeggio with the right hand",
    2,
    oneHand(
      arpeggio(minor("Natural"), "RootPosition"),
      natural("E"),
      "RightHand",
      octaves(2),
    ),
  ],
  [
    "the C harmonic minor scale with the right hand",
    3,
    oneHand(scale(minor("Harmonic")), natural("C"), "RightHand", octaves(2)),
  ],
  [
    "the E major contrary-motion scale",
    3,
    together("Contrary", scale(major), natural("E"), natural("E"), octaves(2)),
  ],
  [
    "the chromatic contrary-motion scale from D",
    3,
    together("Contrary", chromatic, natural("D"), natural("D"), octaves(1)),
  ],
  [
    "the G minor arpeggio with hands together",
    3,
    together(
      "Similar",
      arpeggio(minor("Natural"), "RootPosition"),
      natural("G"),
      natural("G"),
      octaves(2),
    ),
  ],
  [
    "the E♭ major arpeggio with the left hand",
    3,
    oneHand(arpeggio(major, "RootPosition"), flat("E"), "LeftHand", octaves(2)),
  ],
  [
    "the F♯ major scale with the left hand",
    4,
    oneHand(scale(major), sharp("F"), "LeftHand", octaves(2)),
  ],
  [
    "the C harmonic minor contrary-motion scale",
    4,
    together(
      "Contrary",
      scale(minor("Harmonic")),
      natural("C"),
      natural("C"),
      octaves(2),
    ),
  ],
  [
    "the chromatic scale from F♯ with hands together",
    4,
    together("Similar", chromatic, sharp("F"), sharp("F"), octaves(2)),
  ],
  [
    "the A♭ major arpeggio with the right hand",
    4,
    oneHand(
      arpeggio(major, "RootPosition"),
      flat("A"),
      "RightHand",
      octaves(2),
    ),
  ],
  [
    "the F harmonic minor scale with the left hand",
    5,
    oneHand(scale(minor("Harmonic")), natural("F"), "LeftHand", octaves(2)),
  ],
  [
    "the E♭ harmonic minor scale with hands together",
    5,
    together(
      "Similar",
      scale(minor("Harmonic")),
      flat("E"),
      flat("E"),
      octaves(2),
    ),
  ],
  [
    "the C♯ harmonic minor contrary-motion scale",
    5,
    together(
      "Contrary",
      scale(minor("Harmonic")),
      sharp("C"),
      sharp("C"),
      octaves(2),
    ),
  ],
  [
    "the chromatic contrary-motion scale from F♯ and A♯",
    5,
    together("Contrary", chromatic, sharp("F"), sharp("A"), octaves(2)),
  ],
  [
    "the F minor arpeggio with hands together",
    5,
    together(
      "Similar",
      arpeggio(minor("Natural"), "RootPosition"),
      natural("F"),
      natural("F"),
      octaves(2),
    ),
  ],
  [
    "the diminished seventh from B with the left hand",
    5,
    oneHand(
      { kind: "DiminishedSeventh" },
      natural("B"),
      "LeftHand",
      octaves(2),
    ),
  ],
  [
    "the G♯ melodic minor scale with hands together",
    6,
    together(
      "Similar",
      scale(minor("Melodic")),
      sharp("G"),
      sharp("G"),
      octaves(4),
    ),
  ],
  [
    "the G♯ harmonic minor scale with hands together",
    6,
    together(
      "Similar",
      scale(minor("Harmonic")),
      sharp("G"),
      sharp("G"),
      octaves(4),
    ),
  ],
  [
    "the B harmonic minor contrary-motion scale",
    6,
    together(
      "Contrary",
      scale(minor("Harmonic")),
      natural("B"),
      natural("B"),
      octaves(2),
    ),
  ],
  [
    "the chromatic scale from G♯ with hands together",
    6,
    together("Similar", chromatic, sharp("G"), sharp("G"), octaves(4)),
  ],
  [
    "the A♭ major arpeggio with hands together",
    6,
    together(
      "Similar",
      arpeggio(major, "RootPosition"),
      flat("A"),
      flat("A"),
      octaves(4),
    ),
  ],
  [
    "the dominant seventh in F",
    6,
    together(
      "Similar",
      { kind: "DominantSeventh" },
      natural("F"),
      natural("F"),
      octaves(4),
    ),
  ],
  [
    "the diminished seventh from G♯",
    6,
    together(
      "Similar",
      { kind: "DiminishedSeventh" },
      sharp("G"),
      sharp("G"),
      octaves(4),
    ),
  ],
  [
    "the B♭ melodic minor scale with hands together",
    7,
    together(
      "Similar",
      scale(minor("Melodic")),
      flat("B"),
      flat("B"),
      octaves(4),
    ),
  ],
  [
    "the D♭ major scale a third apart",
    7,
    item(
      scale(major),
      flat("D"),
      {
        kind: "Together",
        motion: "Similar",
        left: flat("D"),
        right: natural("F"),
      },
      octaves(4),
    ),
  ],
  [
    "the E harmonic minor scale a third apart",
    7,
    item(
      scale(minor("Harmonic")),
      natural("E"),
      {
        kind: "Together",
        motion: "Similar",
        left: natural("E"),
        right: natural("G"),
      },
      octaves(4),
    ),
  ],
  [
    "the C♯ harmonic minor contrary-motion scale",
    7,
    together(
      "Contrary",
      scale(minor("Harmonic")),
      sharp("C"),
      sharp("C"),
      octaves(2),
    ),
  ],
  [
    "the chromatic contrary-motion scale from C♯ and E",
    7,
    together("Contrary", chromatic, sharp("C"), natural("E"), octaves(2)),
  ],
  [
    "the B♭ minor arpeggio in first inversion",
    7,
    together(
      "Similar",
      arpeggio(minor("Natural"), "FirstInversion"),
      flat("B"),
      flat("B"),
      octaves(4),
    ),
  ],
  [
    "the G major scale in thirds with the left hand",
    7,
    oneHand({ kind: "ScaleInThirds" }, natural("G"), "LeftHand", octaves(2)),
  ],
  [
    "the dominant seventh in D♭",
    7,
    together(
      "Similar",
      { kind: "DominantSeventh" },
      flat("D"),
      flat("D"),
      octaves(4),
    ),
  ],
  [
    "the diminished seventh from E",
    7,
    together(
      "Similar",
      { kind: "DiminishedSeventh" },
      natural("E"),
      natural("E"),
      octaves(4),
    ),
  ],
  [
    "the F♯ melodic minor scale with hands together",
    8,
    together(
      "Similar",
      scale(minor("Melodic")),
      sharp("F"),
      sharp("F"),
      octaves(4),
    ),
  ],
  [
    "the A major scale a sixth apart",
    8,
    item(
      scale(major),
      natural("A"),
      {
        kind: "Together",
        motion: "Similar",
        left: sharp("C"),
        right: natural("A"),
      },
      octaves(4),
    ),
  ],
  [
    "the E♭ harmonic minor scale a sixth apart",
    8,
    item(
      scale(minor("Harmonic")),
      flat("E"),
      {
        kind: "Together",
        motion: "Similar",
        left: flat("G"),
        right: flat("E"),
      },
      octaves(4),
    ),
  ],
  [
    "the chromatic scale a sixth apart from E♭ and C",
    8,
    together("Similar", chromatic, flat("E"), natural("C"), octaves(4)),
  ],
  [
    "the C minor arpeggio in second inversion",
    8,
    together(
      "Similar",
      arpeggio(minor("Natural"), "SecondInversion"),
      natural("C"),
      natural("C"),
      octaves(4),
    ),
  ],
  [
    "the E♭ major scale in thirds with the right hand",
    8,
    oneHand({ kind: "ScaleInThirds" }, flat("E"), "RightHand", octaves(2)),
  ],
  [
    "the C major scale in sixths with the left hand",
    8,
    oneHand({ kind: "ScaleInSixths" }, natural("C"), "LeftHand", octaves(2)),
  ],
  [
    "the whole-tone scale from C",
    8,
    together(
      "Similar",
      { kind: "WholeTone" },
      natural("C"),
      natural("C"),
      octaves(4),
    ),
  ],
  [
    "the dominant seventh in F♯",
    8,
    together(
      "Similar",
      { kind: "DominantSeventh" },
      sharp("F"),
      sharp("F"),
      octaves(4),
    ),
  ],
  [
    "the diminished seventh from E♭",
    8,
    together(
      "Similar",
      { kind: "DiminishedSeventh" },
      flat("E"),
      flat("E"),
      octaves(4),
    ),
  ],
];

describe("Scales.Requirements", () => {
  describe("forLevel asks for as many items of each kind as the table gives", () => {
    for (const [level, expected] of expectedCounts)
      it(`at ${Level.name(level)}`, () => {
        expect(kindCounts(level)).toEqual(expected);
      });
  });

  it("forLevel introduces each kind at the level the soundness criterion gives", () => {
    expect(allKinds.map((kind) => [Kind.id(kind), firstLevelOf(kind)])).toEqual(
      expectedFirstLevels.map(([kind, level]) => [Kind.id(kind), level]),
    );
  });

  describe("forLevel asks for", () => {
    for (const [label, level, expected] of cells)
      it(`${label} at ${Level.name(level)}`, () => {
        expect(
          Requirements.forLevel(level).some((each) => equals(each, expected)),
          `${Item.id(expected)} is missing`,
        ).toEqual(true);
      });
  });

  describe("ids", () => {
    it("are unique among the items that differ", () => {
      expect(uniqueBy(Item.id, allItems).length).toEqual(allItems.length);
    });

    it("are found again by find", () => {
      expect(
        allItems
          .filter((each) => !equals(Requirements.find(Item.id(each)), each))
          .map(Item.id),
      ).toEqual([]);
    });

    it("are not found when unknown", () => {
      expect(Requirements.find("scale.h-major.right.1-octave")).toEqual(
        undefined,
      );
    });

    it("stay the same when an item recurs at a later level", () => {
      expect(
        Requirements.forLevel(2)
          .map(Item.id)
          .includes("scale.c-major.contrary.c.2-octaves"),
      ).toEqual(true);
    });
  });

  describe("ids stay as first shipped", () => {
    it("at the Initial level", () => {
      expect(idsAt(0)).toEqual([
        "scale.c-major.right.1-octave",
        "scale.c-major.left.1-octave",
        "scale.d-natural-minor.right.1-octave",
        "scale.d-natural-minor.left.1-octave",
        "scale.c-major.contrary.c.fifth",
        "arpeggio.c-major.right.fifth",
        "arpeggio.c-major.left.fifth",
        "arpeggio.d-minor.right.fifth",
        "arpeggio.d-minor.left.fifth",
      ]);
    });

    it("at Level 5", () => {
      expect(idsAt(5)).toEqual([
        "scale.a-flat-major.right.2-octaves",
        "scale.a-flat-major.left.2-octaves",
        "scale.f-harmonic-minor.right.2-octaves",
        "scale.f-harmonic-minor.left.2-octaves",
        "scale.a-major.together.a.2-octaves",
        "scale.e-major.together.e.2-octaves",
        "scale.b-major.together.b.2-octaves",
        "scale.f-sharp-major.together.f-sharp.2-octaves",
        "scale.d-flat-major.together.d-flat.2-octaves",
        "scale.f-sharp-harmonic-minor.together.f-sharp.2-octaves",
        "scale.c-sharp-harmonic-minor.together.c-sharp.2-octaves",
        "scale.g-sharp-harmonic-minor.together.g-sharp.2-octaves",
        "scale.e-flat-harmonic-minor.together.e-flat.2-octaves",
        "scale.b-flat-harmonic-minor.together.b-flat.2-octaves",
        "scale.d-flat-major.contrary.d-flat.2-octaves",
        "scale.c-sharp-harmonic-minor.contrary.c-sharp.2-octaves",
        "chromatic.f-sharp.contrary.left-f-sharp.right-a-sharp.2-octaves",
        "arpeggio.a-major.together.a.2-octaves",
        "arpeggio.e-major.together.e.2-octaves",
        "arpeggio.b-major.together.b.2-octaves",
        "arpeggio.f-sharp-major.together.f-sharp.2-octaves",
        "arpeggio.a-flat-major.together.a-flat.2-octaves",
        "arpeggio.d-flat-major.together.d-flat.2-octaves",
        "arpeggio.f-sharp-minor.together.f-sharp.2-octaves",
        "arpeggio.c-sharp-minor.together.c-sharp.2-octaves",
        "arpeggio.g-sharp-minor.together.g-sharp.2-octaves",
        "arpeggio.e-flat-minor.together.e-flat.2-octaves",
        "arpeggio.f-minor.together.f.2-octaves",
        "arpeggio.b-flat-minor.together.b-flat.2-octaves",
        "diminished-seventh.b.right.2-octaves",
        "diminished-seventh.b.left.2-octaves",
      ]);
    });

    it("at Level 8", () => {
      expect(idsAt(8)).toEqual([
        "scale.c-major.together.c.4-octaves",
        "scale.e-flat-major.together.e-flat.4-octaves",
        "scale.f-sharp-major.together.f-sharp.4-octaves",
        "scale.a-major.together.a.4-octaves",
        "scale.c-harmonic-minor.together.c.4-octaves",
        "scale.c-melodic-minor.together.c.4-octaves",
        "scale.e-flat-harmonic-minor.together.e-flat.4-octaves",
        "scale.e-flat-melodic-minor.together.e-flat.4-octaves",
        "scale.f-sharp-harmonic-minor.together.f-sharp.4-octaves",
        "scale.f-sharp-melodic-minor.together.f-sharp.4-octaves",
        "scale.a-harmonic-minor.together.a.4-octaves",
        "scale.a-melodic-minor.together.a.4-octaves",
        "scale.c-major.together.left-e.right-c.4-octaves",
        "scale.e-flat-major.together.left-g.right-e-flat.4-octaves",
        "scale.f-sharp-major.together.left-a-sharp.right-f-sharp.4-octaves",
        "scale.a-major.together.left-c-sharp.right-a.4-octaves",
        "scale.c-harmonic-minor.together.left-e-flat.right-c.4-octaves",
        "scale.e-flat-harmonic-minor.together.left-g-flat.right-e-flat.4-octaves",
        "scale.f-sharp-harmonic-minor.together.left-a.right-f-sharp.4-octaves",
        "scale.a-harmonic-minor.together.left-c.right-a.4-octaves",
        "scale.c-major.contrary.c.2-octaves",
        "scale.e-flat-major.contrary.e-flat.2-octaves",
        "scale.f-sharp-major.contrary.f-sharp.2-octaves",
        "scale.a-major.contrary.a.2-octaves",
        "scale.c-harmonic-minor.contrary.c.2-octaves",
        "scale.e-flat-harmonic-minor.contrary.e-flat.2-octaves",
        "scale.f-sharp-harmonic-minor.contrary.f-sharp.2-octaves",
        "scale.a-harmonic-minor.contrary.a.2-octaves",
        "chromatic.e-flat.together.left-e-flat.right-c.4-octaves",
        "arpeggio-second-inversion.c-major.together.c.4-octaves",
        "arpeggio-second-inversion.e-flat-major.together.e-flat.4-octaves",
        "arpeggio-second-inversion.f-sharp-major.together.f-sharp.4-octaves",
        "arpeggio-second-inversion.a-major.together.a.4-octaves",
        "arpeggio-second-inversion.c-minor.together.c.4-octaves",
        "arpeggio-second-inversion.e-flat-minor.together.e-flat.4-octaves",
        "arpeggio-second-inversion.f-sharp-minor.together.f-sharp.4-octaves",
        "arpeggio-second-inversion.a-minor.together.a.4-octaves",
        "scale-in-thirds.e-flat.right.2-octaves",
        "scale-in-thirds.e-flat.left.2-octaves",
        "scale-in-sixths.c.right.2-octaves",
        "scale-in-sixths.c.left.2-octaves",
        "whole-tone.e-flat.together.e-flat.4-octaves",
        "whole-tone.c.together.c.4-octaves",
        "dominant-seventh.c.together.c.4-octaves",
        "dominant-seventh.e-flat.together.e-flat.4-octaves",
        "dominant-seventh.f-sharp.together.f-sharp.4-octaves",
        "dominant-seventh.a.together.a.4-octaves",
        "diminished-seventh.e-flat.together.e-flat.4-octaves",
        "diminished-seventh.c.together.c.4-octaves",
      ]);
    });
  });

  describe("minorFormsAt", () => {
    const expectedForms: readonly (readonly [number, readonly MinorForm[]])[] =
      [
        [0, ["Natural"]],
        [2, ["Natural"]],
        [3, ["Harmonic"]],
        [5, ["Harmonic"]],
        [6, ["Harmonic", "Melodic"]],
        [8, ["Harmonic", "Melodic"]],
      ];
    for (const [level, expected] of expectedForms)
      it(`gives the minor forms of ${Level.name(level)}`, () => {
        expect(Requirements.minorFormsAt(level)).toEqual(expected);
      });
  });
});
