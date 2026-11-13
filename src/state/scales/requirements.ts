/**
 * The scales and arpeggios each level asks for, following the ABRSM requirements for the matching grade.
 */
import { modBy } from "#core/basics.ts";
import type {
  Inversion,
  Item as ItemType,
  MinorForm,
  Motion,
  Range,
  Shape,
  Tonality,
} from "#state/scales/item.ts";
import * as Item from "#state/scales/item.ts";
import * as Level from "#state/scales/level.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Letter, Spelling } from "#state/score/key.ts";
import * as Key from "#state/score/key.ts";

type Starts = Readonly<{ left: Spelling; right: Spelling }>;

/** The major and minor keys that one cell of the requirements names. */
type Keys = Readonly<{
  majors: readonly Spelling[];
  minors: readonly Spelling[];
}>;

const c: Spelling = { letter: "C", alteration: 0 };
const d: Spelling = { letter: "D", alteration: 0 };
const e: Spelling = { letter: "E", alteration: 0 };
const f: Spelling = { letter: "F", alteration: 0 };
const g: Spelling = { letter: "G", alteration: 0 };
const a: Spelling = { letter: "A", alteration: 0 };
const b: Spelling = { letter: "B", alteration: 0 };
const cSharp: Spelling = { letter: "C", alteration: 1 };
const fSharp: Spelling = { letter: "F", alteration: 1 };
const gSharp: Spelling = { letter: "G", alteration: 1 };
const aSharp: Spelling = { letter: "A", alteration: 1 };
const dFlat: Spelling = { letter: "D", alteration: -1 };
const eFlat: Spelling = { letter: "E", alteration: -1 };
const aFlat: Spelling = { letter: "A", alteration: -1 };
const bFlat: Spelling = { letter: "B", alteration: -1 };

const levelSixKeys: Keys = {
  majors: [d, f, aFlat, b],
  minors: [d, f, gSharp, b],
};

const levelSevenKeys: Keys = {
  majors: [dFlat, e, g, bFlat],
  minors: [cSharp, e, g, bFlat],
};

const levelEightKeys: Keys = {
  majors: [c, eFlat, fSharp, a],
  minors: [c, eFlat, fSharp, a],
};

const octaves = (value: number): Range => ({ kind: "Octaves", value });

const fifth: Range = { kind: "Fifth" };

/** Every item the level asks for, in the order they are listed on the scales level's page. */
export function forLevel(level: number): ItemType[] {
  switch (level) {
    case 0:
      return [
        ...scalesOneHand(level, octaves(1), { majors: [c], minors: [d] }),
        ...contraryMotionScales(fifth, { majors: [c], minors: [] }),
        ...arpeggiosOneHand(fifth, { majors: [c], minors: [d] }),
      ];
    case 1:
      return [
        ...scalesOneHand(level, octaves(2), { majors: [g, f], minors: [a, d] }),
        ...scalesTogether(level, octaves(1), { majors: [c], minors: [] }),
        ...contraryMotionScales(octaves(1), { majors: [c], minors: [] }),
        ...arpeggiosOneHand(octaves(1), { majors: [g], minors: [a] }),
      ];
    case 2:
      return [
        ...scalesOneHand(level, octaves(2), { majors: [d, a], minors: [e, g] }),
        ...scalesTogether(level, octaves(2), {
          majors: [g, f],
          minors: [a, d],
        }),
        ...contraryMotionScales(octaves(2), { majors: [c], minors: [] }),
        ...oneHandEach((hand) => ({
          shape: { kind: "Chromatic" },
          start: d,
          hands: { kind: "OneHand", value: hand },
          range: octaves(1),
        })),
        ...arpeggiosOneHand(octaves(2), { majors: [d, a], minors: [e, g] }),
      ];
    case 3:
      return [
        ...scalesOneHand(level, octaves(2), {
          majors: [bFlat, eFlat],
          minors: [b, c],
        }),
        ...scalesTogether(level, octaves(2), {
          majors: [d, a],
          minors: [e, g],
        }),
        ...contraryMotionScales(octaves(2), { majors: [e], minors: [] }),
        chromatic("Contrary", { left: d, right: d }, octaves(1)),
        ...arpeggiosTogether("RootPosition", octaves(2), {
          majors: [d, a],
          minors: [e, g],
        }),
        ...arpeggiosOneHand(octaves(2), {
          majors: [bFlat, eFlat],
          minors: [b, c],
        }),
      ];
    case 4:
      return [
        ...scalesOneHand(level, octaves(2), {
          majors: [b, fSharp, aFlat],
          minors: [fSharp, f],
        }),
        ...scalesTogether(level, octaves(2), {
          majors: [bFlat, eFlat],
          minors: [b, c],
        }),
        ...contraryMotionScales(octaves(2), { majors: [eFlat], minors: [c] }),
        chromatic("Similar", { left: fSharp, right: fSharp }, octaves(2)),
        ...arpeggiosTogether("RootPosition", octaves(2), {
          majors: [bFlat, eFlat],
          minors: [b, c],
        }),
        ...arpeggiosOneHand(octaves(2), {
          majors: [b, fSharp, aFlat],
          minors: [fSharp, f],
        }),
      ];
    case 5:
      return [
        ...scalesOneHand(level, octaves(2), { majors: [aFlat], minors: [f] }),
        ...scalesTogether(level, octaves(2), {
          majors: [a, e, b, fSharp, dFlat],
          minors: [fSharp, cSharp, gSharp, eFlat, bFlat],
        }),
        ...contraryMotionScales(octaves(2), {
          majors: [dFlat],
          minors: [cSharp],
        }),
        chromatic("Contrary", { left: fSharp, right: aSharp }, octaves(2)),
        ...arpeggiosTogether("RootPosition", octaves(2), {
          majors: [a, e, b, fSharp, aFlat, dFlat],
          minors: [fSharp, cSharp, gSharp, eFlat, f, bFlat],
        }),
        ...oneHandEach((hand) => ({
          shape: { kind: "DiminishedSeventh" },
          start: b,
          hands: { kind: "OneHand", value: hand },
          range: octaves(2),
        })),
      ];
    case 6:
      return [
        ...scalesTogether(level, octaves(4), levelSixKeys),
        ...contraryMotionScales(octaves(2), levelSixKeys),
        ...[gSharp, b].map((start) =>
          chromatic("Similar", { left: start, right: start }, octaves(4)),
        ),
        ...arpeggiosTogether("RootPosition", octaves(4), levelSixKeys),
        ...levelSixKeys.majors.map((start) =>
          togetherFourOctaves({ kind: "DominantSeventh" }, start),
        ),
        ...[gSharp, b].map((start) =>
          togetherFourOctaves({ kind: "DiminishedSeventh" }, start),
        ),
      ];
    case 7:
      return [
        ...scalesTogether(level, octaves(4), levelSevenKeys),
        ...scalesApart(rightOnThirdDegree, levelSevenKeys),
        ...contraryMotionScales(octaves(2), levelSevenKeys),
        chromatic("Contrary", { left: cSharp, right: e }, octaves(2)),
        ...arpeggiosTogether("FirstInversion", octaves(4), levelSevenKeys),
        ...oneHandEach((hand) => ({
          shape: { kind: "ScaleInThirds" },
          start: g,
          hands: { kind: "OneHand", value: hand },
          range: octaves(2),
        })),
        ...levelSevenKeys.majors.map((start) =>
          togetherFourOctaves({ kind: "DominantSeventh" }, start),
        ),
        ...[bFlat, e].map((start) =>
          togetherFourOctaves({ kind: "DiminishedSeventh" }, start),
        ),
      ];
    case 8:
      return [
        ...scalesTogether(level, octaves(4), levelEightKeys),
        ...scalesApart(leftOnThirdDegree, levelEightKeys),
        ...contraryMotionScales(octaves(2), levelEightKeys),
        chromatic("Similar", { left: eFlat, right: c }, octaves(4)),
        ...arpeggiosTogether("SecondInversion", octaves(4), levelEightKeys),
        ...oneHandEach((hand) => ({
          shape: { kind: "ScaleInThirds" },
          start: eFlat,
          hands: { kind: "OneHand", value: hand },
          range: octaves(2),
        })),
        ...oneHandEach((hand) => ({
          shape: { kind: "ScaleInSixths" },
          start: c,
          hands: { kind: "OneHand", value: hand },
          range: octaves(2),
        })),
        ...[eFlat, c].map((start) =>
          togetherFourOctaves({ kind: "WholeTone" }, start),
        ),
        ...levelEightKeys.majors.map((start) =>
          togetherFourOctaves({ kind: "DominantSeventh" }, start),
        ),
        ...[eFlat, c].map((start) =>
          togetherFourOctaves({ kind: "DiminishedSeventh" }, start),
        ),
      ];
    default:
      return [];
  }
}

/** The item of any level with the given id. */
export function find(itemId: string): ItemType | undefined {
  return Level.all
    .flatMap(forLevel)
    .filter((item) => Item.id(item) === itemId)[0];
}

/** The forms a level's minor scales are written in, apart from contrary-motion scales and scales a third or a sixth apart, which always use the harmonic form. */
export function minorFormsAt(level: number): MinorForm[] {
  if (level <= 2) return ["Natural"];
  if (level <= 5) return ["Harmonic"];
  return ["Harmonic", "Melodic"];
}

// Building the items of one cell

function scalesOneHand(level: number, range: Range, keys: Keys): ItemType[] {
  return tonalities(minorFormsAt(level), keys).flatMap(([tonality, key]) =>
    oneHandEach((hand) => ({
      shape: { kind: "Scale", value: tonality },
      start: key,
      hands: { kind: "OneHand", value: hand },
      range,
    })),
  );
}

function scalesTogether(level: number, range: Range, keys: Keys): ItemType[] {
  return tonalities(minorFormsAt(level), keys).map(([tonality, key]) =>
    together("Similar", { kind: "Scale", value: tonality }, key, range),
  );
}

function contraryMotionScales(range: Range, keys: Keys): ItemType[] {
  return tonalities(["Harmonic"], keys).map(([tonality, key]) =>
    together("Contrary", { kind: "Scale", value: tonality }, key, range),
  );
}

/** Scales a third or a sixth apart, given where each hand starts in the key, always in four octaves. */
function scalesApart(
  startsIn: (tonality: Tonality, key: Spelling) => Starts,
  keys: Keys,
): ItemType[] {
  return tonalities(["Harmonic"], keys).map(([tonality, key]) => ({
    shape: { kind: "Scale", value: tonality },
    start: key,
    hands: { kind: "Together", motion: "Similar", ...startsIn(tonality, key) },
    range: octaves(4),
  }));
}

function arpeggiosOneHand(range: Range, keys: Keys): ItemType[] {
  return tonalities([arpeggioMinorForm], keys).flatMap(([tonality, key]) =>
    oneHandEach((hand) => ({
      shape: { kind: "Arpeggio", tonality, inversion: "RootPosition" },
      start: key,
      hands: { kind: "OneHand", value: hand },
      range,
    })),
  );
}

function arpeggiosTogether(
  inversion: Inversion,
  range: Range,
  keys: Keys,
): ItemType[] {
  return tonalities([arpeggioMinorForm], keys).map(([tonality, key]) =>
    together("Similar", { kind: "Arpeggio", tonality, inversion }, key, range),
  );
}

/** The one minor form every minor arpeggio is given, since an arpeggio has the same notes in every form. */
const arpeggioMinorForm: MinorForm = "Natural";

function chromatic(motion: Motion, starts: Starts, range: Range): ItemType {
  return {
    shape: { kind: "Chromatic" },
    start: starts.left,
    hands: { kind: "Together", motion, ...starts },
    range,
  };
}

function togetherFourOctaves(shape: Shape, start: Spelling): ItemType {
  return together("Similar", shape, start, octaves(4));
}

function together(
  motion: Motion,
  shape: Shape,
  start: Spelling,
  range: Range,
): ItemType {
  return {
    shape,
    start,
    hands: { kind: "Together", motion, left: start, right: start },
    range,
  };
}

/** The same item for the right hand and then the left, since ABRSM asks for one-hand items with each hand separately. */
function oneHandEach(itemFor: (hand: Hand) => ItemType): ItemType[] {
  return [itemFor("RightHand"), itemFor("LeftHand")];
}

/** Each major key, then each minor key in each of the given forms. */
function tonalities(
  forms: readonly MinorForm[],
  keys: Keys,
): (readonly [Tonality, Spelling])[] {
  return [
    ...keys.majors.map((key) => [{ kind: "Major" }, key] as const),
    ...keys.minors.flatMap((key) =>
      forms.map((form) => [{ kind: "Minor", value: form }, key] as const),
    ),
  ];
}

// Where each hand starts in a scale a third or a sixth apart

function rightOnThirdDegree(tonality: Tonality, key: Spelling): Starts {
  return { left: key, right: thirdDegree(tonality, key) };
}

/** Starts the left hand on the third degree and the right hand on the key note above it, as ABRSM's chromatic scale a sixth apart does. */
function leftOnThirdDegree(tonality: Tonality, key: Spelling): Starts {
  return { left: thirdDegree(tonality, key), right: key };
}

/** The third note of the key's scale: a major third above the key note in a major key and a minor third in a minor key. */
function thirdDegree(tonality: Tonality, key: Spelling): Spelling {
  const semitones = tonality.kind === "Major" ? 4 : 3;
  const letter = letterTwoAbove(key.letter);
  const natural: Spelling = { letter, alteration: 0 };
  const alteration =
    modBy(
      12,
      Key.pitchClassOf(key) + semitones - Key.pitchClassOf(natural) + 6,
    ) - 6;
  return { ...natural, alteration };
}

function letterTwoAbove(letter: Letter): Letter {
  switch (letter) {
    case "C":
      return "E";
    case "D":
      return "F";
    case "E":
      return "G";
    case "F":
      return "A";
    case "G":
      return "B";
    case "A":
      return "C";
    case "B":
      return "D";
  }
}
