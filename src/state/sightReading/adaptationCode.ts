/**
 * A number that stands for the adaptations fitting a candidate to a level, so that the exercise index can store them compactly.
 * It covers what adaptation to a level produces: an optional augmentation, an optional reduction of the right hand to its top voice,
 * optional removal of ornaments, optional thinning of chords, an optional octave shift of one hand,
 * an optional transposition with its mode, and an optional choice of one hand, in that order.
 */
import { idiv, modBy } from "#core/basics.ts";
import { equals } from "#core/equals.ts";
import type { Adaptation } from "#state/sightReading/exercise.ts";

/** The ranges a transposition's semitones and target key signature fall within. */
const semitoneRange = [-6, 6] as const;

const fifthsRange = [-7, 7] as const;

/**
 * The code of the adaptations, in which the choice of hand is the remainder after division by three,
 * and the adaptations in `flags` add multiples of `flagUnit`, which every transposition stays below.
 * An octave shift by more than one octave is not coded and is left out.
 */
export function fromAdaptations(adaptations: readonly Adaptation[]): number {
  let code = 0;
  for (const adaptation of adaptations) code = addCode(adaptation, code);
  return code;
}

function addCode(adaptation: Adaptation, code: number): number {
  switch (adaptation.kind) {
    case "Transposed":
      return (
        code +
        3 *
          (1 +
            (modeCode(adaptation.mode) * width(semitoneRange) +
              offset(semitoneRange, adaptation.semitones)) *
              width(fifthsRange) +
            offset(fifthsRange, adaptation.targetFifths))
      );
    case "OneHand":
      return code + (adaptation.value === "RightHand" ? 1 : 2);
    default:
      return flags.reduce(
        (total, flag, bit) =>
          equals(flag, adaptation) ? total + 2 ** bit * flagUnit : total,
        code,
      );
  }
}

export function toAdaptations(code: number): Adaptation[] {
  const codedFlags = idiv(code, flagUnit);
  const rest = modBy(flagUnit, code);
  return [
    ...flags.flatMap((flag, bit) => flagged(2 ** bit, flag, codedFlags)),
    ...transpositionOf(idiv(rest, 3)),
    ...handOf(modBy(3, rest)),
  ];
}

/** The adaptations coded as flags, each by a power of two times `flagUnit`, in the order they are decoded. */
const flags = [
  { kind: "Augmented" },
  { kind: "TopVoiceOnly" },
  { kind: "OrnamentsRemoved" },
  { kind: "ThinnedChords" },
  { kind: "OctaveShift", hand: "RightHand", octaves: -1 },
  { kind: "OctaveShift", hand: "RightHand", octaves: 1 },
  { kind: "OctaveShift", hand: "LeftHand", octaves: -1 },
  { kind: "OctaveShift", hand: "LeftHand", octaves: 1 },
] satisfies Adaptation[];

/** The smallest code above every code of a transposition and one hand. */
const flagUnit = 3 * (1 + 2 * width(semitoneRange) * width(fifthsRange));

function modeCode(mode: "Major" | "Minor"): number {
  return mode === "Minor" ? 1 : 0;
}

function flagged(
  bit: number,
  adaptation: Adaptation,
  codedFlags: number,
): Adaptation[] {
  return modBy(2, idiv(codedFlags, bit)) === 1 ? [adaptation] : [];
}

function transpositionOf(transposition: number): Adaptation[] {
  if (transposition === 0) return [];
  const moves = idiv(transposition - 1, width(fifthsRange));
  return [
    {
      kind: "Transposed",
      semitones: semitoneRange[0] + modBy(width(semitoneRange), moves),
      targetFifths:
        fifthsRange[0] + modBy(width(fifthsRange), transposition - 1),
      mode: idiv(moves, width(semitoneRange)) === 1 ? "Minor" : "Major",
    },
  ];
}

function handOf(hand: number): Adaptation[] {
  switch (hand) {
    case 1:
      return [{ kind: "OneHand", value: "RightHand" }];
    case 2:
      return [{ kind: "OneHand", value: "LeftHand" }];
    default:
      return [];
  }
}

function offset([low]: readonly [number, number], value: number): number {
  return value - low;
}

function width([low, high]: readonly [number, number]): number {
  return high - low + 1;
}
