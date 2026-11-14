/** Harmonic progressions: orders of functions that, Burstein says, make up the harmonic structure of most tonal music. */
import type { HarmonicFunction } from "#state/harmonicAnalysis/patterns/harmonicFunction.ts";
import type { Numeral } from "#state/harmonicAnalysis/patterns/numeral.ts";
import {
  burstein,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

export type Shape =
  | "TonicDominantTonic"
  | "TonicSubdominantDominantTonic"
  | "TonicSubdominantTonic";

type ProgressionEntry = Pattern &
  Readonly<{
    shape: Shape;
    /** The functions in order. A chord may repeat, or move to another of the same function, before the progression moves on. */
    functions: readonly HarmonicFunction[];
    /** The numerals a step allows, where the progression names a chord rather than any chord of the function. */
    allows?: Partial<Record<HarmonicFunction, (numeral: Numeral) => boolean>>;
    symbol: string;
  }>;

export const progressionEntries: readonly ProgressionEntry[] = [
  {
    id: "tonic-dominant-tonic",
    shape: "TonicDominantTonic",
    name: "Tonic–dominant–tonic",
    symbol: "T–D–T",
    layer: "Phrase",
    definition:
      "A tonic chord moving to a dominant chord and back to a tonic. Within each function a chord may repeat, or move to another chord of the same function, before the progression moves on.",
    citation: burstein(115),
    presupposes: ["tonic-function", "dominant-function"],
    functions: ["Tonic", "Dominant", "Tonic"],
  },
  {
    id: "tonic-subdominant-dominant-tonic",
    shape: "TonicSubdominantDominantTonic",
    name: "Tonic–subdominant–dominant–tonic",
    symbol: "T–S–D–T",
    layer: "Phrase",
    definition:
      "A tonic chord moving through a subdominant chord to a dominant and back to a tonic. Within each function a chord may repeat, or move to another chord of the same function, before the progression moves on.",
    citation: burstein(116),
    presupposes: [
      "tonic-function",
      "subdominant-function",
      "dominant-function",
    ],
    functions: ["Tonic", "Subdominant", "Dominant", "Tonic"],
  },
  {
    id: "tonic-subdominant-tonic",
    shape: "TonicSubdominantTonic",
    name: "Tonic–subdominant–tonic",
    symbol: "T–S–T",
    layer: "Phrase",
    definition:
      "IV between two tonic chords, either of which may be in first inversion, so that IV embellishes the tonic harmony.",
    citation: burstein(239),
    presupposes: ["tonic-function", "subdominant-function"],
    functions: ["Tonic", "Subdominant", "Tonic"],
    allows: {
      Subdominant: (numeral) =>
        numeral.kind === "Diatonic" && numeral.degree === 4,
    },
  },
];

export function entryOfShape(shape: Shape): ProgressionEntry {
  return (
    progressionEntries.find((entry) => entry.shape === shape) ??
    (progressionEntries[0] as ProgressionEntry)
  );
}

export const progressionConditions = {
  inOrder:
    "Its chords follow one another, each beginning where the one before ends, in one key.",
  functions: (heard: number, all: number) =>
    `${heard} of its ${all} functions have been heard in order.`,
} as const;

/** How far a succession of functions, with repeats already merged, goes through the progression's functions: undefined if it leaves them. */
export function stepsMatched(
  shape: Shape,
  functions: readonly HarmonicFunction[],
): number | undefined {
  const expected = entryOfShape(shape).functions;
  if (functions.length > expected.length) return undefined;
  return functions.every((each, index) => each === expected[index])
    ? functions.length
    : undefined;
}

/** The share of the progression's functions heard in order. */
export function progressionFit(shape: Shape, matched: number): number {
  return matched / entryOfShape(shape).functions.length;
}
