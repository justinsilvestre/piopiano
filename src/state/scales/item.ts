/**
 * One scale or arpeggio that a scales level asks for: its shape, the note it starts from, the hands that play it, and how far it goes.
 *
 * `start` is the key note, or the note that a chromatic, whole-tone, or diminished-seventh item is named from.
 * For a dominant seventh it is the key, and the notes are built from its dominant.
 * A hands-together item also gives the note each hand starts on, since the hands may start on different notes of the key, as in a scale a sixth apart.
 * In similar motion the right hand starts on the lowest note above the left hand's start with its spelling, so the same spelling means an octave apart.
 * In contrary motion the right hand starts at or above the left hand's start, so the same spelling means a unison.
 */
import { modBy } from "#core/basics.ts";
import { equals } from "#core/equals.ts";
import type * as Kind from "#state/scales/kind.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Letter, Spelling } from "#state/score/key.ts";

export type Item = Readonly<{
  shape: Shape;
  start: Spelling;
  hands: Hands;
  range: Range;
}>;

/** A scale in thirds or sixths is played by one hand as a run of two-note chords: in thirds with the key note as the lower note, in sixths as the upper note. */
export type Shape =
  | { kind: "Scale"; value: Tonality }
  | { kind: "ScaleInThirds" }
  | { kind: "ScaleInSixths" }
  | { kind: "Chromatic" }
  | { kind: "WholeTone" }
  | { kind: "Arpeggio"; tonality: Tonality; inversion: Inversion }
  | { kind: "DominantSeventh" }
  | { kind: "DiminishedSeventh" };

export type Tonality = { kind: "Major" } | { kind: "Minor"; value: MinorForm };

export type MinorForm = "Natural" | "Harmonic" | "Melodic";

export type Inversion = "RootPosition" | "FirstInversion" | "SecondInversion";

/** One hand alone, or both hands together, with the spelling of each hand's starting note. */
export type Hands =
  | { kind: "OneHand"; value: Hand }
  | { kind: "Together"; motion: Motion; left: Spelling; right: Spelling };

export type Motion = "Similar" | "Contrary";

/** How far the item goes up before it comes back down: up to the fifth note above the start, or a number of octaves. */
export type Range = { kind: "Fifth" } | { kind: "Octaves"; value: number };

type Starts = Readonly<{ left: Spelling; right: Spelling }>;

/**
 * A stable id made from the item's parameters alone, never from a level, such as "scale.d-harmonic-minor.together.d.4-octaves".
 * Recorded attempts refer to items by this id, so an id must never change once shipped.
 */
export function id(item: Item): string {
  return [
    shapeId(item.shape, item.start),
    handsId(item.hands),
    rangeId(item.range),
  ].join(".");
}

function shapeId(shape: Shape, start: Spelling): string {
  switch (shape.kind) {
    case "Scale":
      return `scale.${spellingId(start)}-${tonalityId(shape.value)}`;
    case "ScaleInThirds":
      return `scale-in-thirds.${spellingId(start)}`;
    case "ScaleInSixths":
      return `scale-in-sixths.${spellingId(start)}`;
    case "Chromatic":
      return `chromatic.${spellingId(start)}`;
    case "WholeTone":
      return `whole-tone.${spellingId(start)}`;
    case "Arpeggio":
      return `${inversionId(shape.inversion)}.${spellingId(start)}-${modeName(shape.tonality)}`;
    case "DominantSeventh":
      return `dominant-seventh.${spellingId(start)}`;
    case "DiminishedSeventh":
      return `diminished-seventh.${spellingId(start)}`;
  }
}

function tonalityId(tonality: Tonality): string {
  switch (tonality.kind) {
    case "Major":
      return "major";
    case "Minor":
      return `${minorFormName(tonality.value)}-minor`;
  }
}

function inversionId(inversion: Inversion): string {
  switch (inversion) {
    case "RootPosition":
      return "arpeggio";
    case "FirstInversion":
      return "arpeggio-first-inversion";
    case "SecondInversion":
      return "arpeggio-second-inversion";
  }
}

function handsId(hands: Hands): string {
  switch (hands.kind) {
    case "OneHand":
      return hands.value === "RightHand" ? "right" : "left";
    case "Together":
      return hands.motion === "Similar"
        ? `together.${startsId(hands)}`
        : `contrary.${startsId(hands)}`;
  }
}

function startsId({ left, right }: Starts): string {
  if (equals(left, right)) return spellingId(left);
  return `left-${spellingId(left)}.right-${spellingId(right)}`;
}

function rangeId(range: Range): string {
  switch (range.kind) {
    case "Fifth":
      return "fifth";
    case "Octaves":
      return range.value === 1 ? "1-octave" : `${range.value}-octaves`;
  }
}

function spellingId(spelling: Spelling): string {
  return (
    letterName(spelling.letter).toLowerCase() +
    alterationName("-sharp", "-flat", spelling.alteration)
  );
}

/** The item's full name, such as "G major scale, hands together, two octaves". */
export function name(item: Item): string {
  return [...namePhrases(item), rangeName(item.range)].join(", ");
}

function namePhrases(item: Item): string[] {
  switch (item.hands.kind) {
    case "OneHand":
      return [subject(item), handName(item.hands.value)];
    case "Together": {
      const starts = item.hands;
      if (!equals(starts.left, starts.right) && !isKeyed(item.shape)) {
        return [
          `${shapeNoun(item.shape)} ${relationName(starts.motion, starts)}`,
          `left hand from ${spellingName(starts.left)} and right hand from ${spellingName(starts.right)}`,
        ];
      }
      return [
        subject(item),
        `hands together ${relationName(starts.motion, starts)}`.trimEnd(),
      ];
    }
  }
}

/** Tells whether the item is named by its key, rather than by the note it starts from. */
function isKeyed(shape: Shape): boolean {
  return !["Chromatic", "WholeTone", "DiminishedSeventh"].includes(shape.kind);
}

function subject(item: Item): string {
  const shape = item.shape;
  switch (shape.kind) {
    case "Scale":
      return `${spellingName(item.start)} ${tonalityName(shape.value)} scale`;
    case "ScaleInThirds":
      return `${spellingName(item.start)} major scale in thirds`;
    case "ScaleInSixths":
      return `${spellingName(item.start)} major scale in sixths`;
    case "Arpeggio":
      return `${spellingName(item.start)} ${modeName(shape.tonality)} arpeggio${inversionName(shape.inversion)}`;
    case "DominantSeventh":
      return `Dominant seventh in ${spellingName(item.start)}`;
    default:
      return `${shapeNoun(shape)} from ${spellingName(item.start)}`;
  }
}

function shapeNoun(shape: Shape): string {
  switch (shape.kind) {
    case "WholeTone":
      return "Whole-tone scale";
    case "DiminishedSeventh":
      return "Diminished seventh";
    default:
      return "Chromatic scale";
  }
}

function tonalityName(tonality: Tonality): string {
  if (tonality.kind === "Major") return "major";
  if (tonality.value === "Natural") return "minor";
  return `${minorFormName(tonality.value)} minor`;
}

function minorFormName(form: MinorForm): string {
  switch (form) {
    case "Natural":
      return "natural";
    case "Harmonic":
      return "harmonic";
    case "Melodic":
      return "melodic";
  }
}

/** Names the mode alone, since an arpeggio has the same notes in every minor form. */
function modeName(tonality: Tonality): string {
  return tonality.kind === "Major" ? "major" : "minor";
}

function inversionName(inversion: Inversion): string {
  switch (inversion) {
    case "RootPosition":
      return "";
    case "FirstInversion":
      return " in first inversion";
    case "SecondInversion":
      return " in second inversion";
  }
}

/** How the hands move and how far apart they start, or nothing for similar motion an octave apart. */
function relationName(motion: Motion, starts: Starts): string {
  const apart = equals(starts.left, starts.right)
    ? ""
    : `${intervalName(letterSteps(starts))} apart`;
  return motion === "Similar" ? apart : `in contrary motion ${apart}`.trimEnd();
}

/** How many letters the right hand's starting note is above the left hand's: 2 for a third, 5 for a sixth. */
function letterSteps({ left, right }: Starts): number {
  return modBy(7, letterIndex(right.letter) - letterIndex(left.letter));
}

function intervalName(steps: number): string {
  switch (steps) {
    case 1:
      return "a second";
    case 2:
      return "a third";
    case 3:
      return "a fourth";
    case 4:
      return "a fifth";
    case 5:
      return "a sixth";
    case 6:
      return "a seventh";
    default:
      return "an octave";
  }
}

function handName(hand: Hand): string {
  return hand === "RightHand" ? "right hand" : "left hand";
}

function rangeName(range: Range): string {
  if (range.kind === "Fifth") return "over a fifth";
  switch (range.value) {
    case 1:
      return "one octave";
    case 2:
      return "two octaves";
    case 4:
      return "four octaves";
    default:
      return `${range.value} octaves`;
  }
}

function spellingName(spelling: Spelling): string {
  return (
    letterName(spelling.letter) + alterationName("♯", "♭", spelling.alteration)
  );
}

function alterationName(
  sharpName: string,
  flatName: string,
  alteration: number,
): string {
  if (alteration > 0) return sharpName.repeat(alteration);
  return flatName.repeat(-alteration);
}

function letterName(letter: Letter): string {
  return "CDEFGAB".slice(letterIndex(letter), letterIndex(letter) + 1);
}

function letterIndex(letter: Letter): number {
  return "CDEFGAB".indexOf(letter);
}

/** The kinds the item belongs to. The first is the kind it is shown under; a level check treats an item as an example of each of its kinds. */
export function kinds(item: Item): Kind.Kind[] {
  const shape = item.shape;
  switch (shape.kind) {
    case "Scale":
      return [scaleKind(item.hands), ...minorFormKinds(shape.value)];
    case "ScaleInThirds":
      return ["ScaleInThirds"];
    case "ScaleInSixths":
      return ["ScaleInSixths"];
    case "Chromatic":
      return [chromaticKind(item.hands)];
    case "WholeTone":
      return ["WholeToneScale"];
    case "Arpeggio":
      return [arpeggioKind(shape.inversion, item.hands)];
    case "DominantSeventh":
      return ["DominantSeventh"];
    case "DiminishedSeventh":
      return ["DiminishedSeventh"];
  }
}

function scaleKind(hands: Hands): Kind.Kind {
  if (hands.kind === "OneHand") return "ScaleOneHand";
  if (hands.motion === "Contrary") return "ContraryMotionScale";
  if (equals(hands.left, hands.right)) return "ScaleHandsTogether";
  if (letterSteps(hands) === 2) return "ScalesAThirdApart";
  return "ScalesASixthApart";
}

function minorFormKinds(tonality: Tonality): Kind.Kind[] {
  if (tonality.kind === "Minor" && tonality.value === "Harmonic")
    return ["HarmonicMinorScale"];
  if (tonality.kind === "Minor" && tonality.value === "Melodic")
    return ["MelodicMinorScale"];
  return [];
}

function chromaticKind(hands: Hands): Kind.Kind {
  if (hands.kind === "OneHand") return "ChromaticScale";
  if (hands.motion === "Contrary") return "ChromaticContraryMotionScale";
  if (equals(hands.left, hands.right)) return "ChromaticScaleHandsTogether";
  return "ChromaticScaleASixthApart";
}

function arpeggioKind(inversion: Inversion, hands: Hands): Kind.Kind {
  if (inversion === "FirstInversion") return "ArpeggioFirstInversion";
  if (inversion === "SecondInversion") return "ArpeggioSecondInversion";
  return hands.kind === "OneHand" ? "ArpeggioOneHand" : "ArpeggioHandsTogether";
}
