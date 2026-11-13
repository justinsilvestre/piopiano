/**
 * The key of a piece or a section: the scale and central note its music is built around.
 * Finding the key of some music is done in `Score.KeyFinding`.
 */

import { modBy, range } from "#core/basics.ts";
import * as D from "#core/decode.ts";
import { equals } from "#core/equals.ts";
import type { Json } from "#core/json.ts";
import type { Mode } from "#state/score/keySignature.ts";
import * as KeySignature from "#state/score/keySignature.ts";

export type Key = Readonly<{
  tonic: Spelling;
  mode: Mode;
}>;

/** A note name as written: a letter and how many semitones it is raised (positive) or lowered (negative). */
export type Spelling = Readonly<{
  letter: Letter;
  alteration: number;
}>;

export type Letter = "C" | "D" | "E" | "F" | "G" | "A" | "B";

/** What the user picked in place of the key the app works out: a key of their own, or no key at all. */
export type ChosenKey =
  | (Readonly<{ kind: "ChoseKey" }> & Key)
  | Readonly<{ kind: "ChoseNoKey" }>;

/** The key to show, given what the user chose, if anything, and the key the app worked out. */
export function shown(
  chosen: ChosenKey | undefined,
  workedOut: Key | undefined,
): Key | undefined {
  if (chosen === undefined) return workedOut;
  if (chosen.kind === "ChoseKey")
    return { tonic: chosen.tonic, mode: chosen.mode };
  return undefined;
}

/** Whether two keys are the same, counting enharmonic spellings such as F♯ major and G♭ major as one key. */
export function isSameKey(first: Key, second: Key): boolean {
  return (
    first.mode === second.mode &&
    pitchClassOf(first.tonic) === pitchClassOf(second.tonic)
  );
}

/** The number of semitones a note lies above the C below it. */
export function pitchClassOf(spelling: Spelling): number {
  return modBy(12, letterSemitones(spelling.letter) + spelling.alteration);
}

function letterSemitones(letter: Letter): number {
  switch (letter) {
    case "C":
      return 0;
    case "D":
      return 2;
    case "E":
      return 4;
    case "F":
      return 5;
    case "G":
      return 7;
    case "A":
      return 9;
    case "B":
      return 11;
  }
}

/** The key's name in English, such as "F♯ major" or "D Dorian". */
export function name(key: Key): string {
  return `${spellingName(key.tonic)} ${modeName(key.mode)}`;
}

function spellingName(spelling: Spelling): string {
  return letterName(spelling.letter) + alterationName(spelling.alteration);
}

function letterName(letter: Letter): string {
  return letter;
}

function alterationName(alteration: number): string {
  if (alteration > 0) return "♯".repeat(alteration);
  return "♭".repeat(Math.max(0, -alteration));
}

function modeName(mode: Mode): string {
  switch (mode) {
    case "Major":
      return "major";
    case "Minor":
      return "minor";
    default:
      return capitalize(KeySignature.modeToString(mode));
  }
}

function capitalize(text: string): string {
  return text.slice(0, 1).toUpperCase() + text.slice(1);
}

/**
 * Every major and minor key with a key signature of up to seven sharps or flats, majors first,
 * each group ordered from most flats to most sharps.
 */
export const choices: readonly Key[] = [
  ...range(-7, 7).map((fifths) => fromSignature("Major", fifths)),
  ...range(-7, 7).map((fifths) => fromSignature("Minor", fifths)),
];

/**
 * The key in the given mode whose signature has the given number of sharps (positive) or flats (negative),
 * such as D Dorian for no sharps or flats.
 */
export function fromSignature(mode: Mode, fifths: number): Key {
  return {
    tonic: spellingOnLineOfFifths(fifths + tonicFifthsAboveMajor(mode)),
    mode,
  };
}

/** The key signature's sharps (positive) or flats (negative) of a key, if its tonic is spelled in one of the signatures `fromSignature` gives. */
export function signatureOf(key: Key): number | undefined {
  return range(-7, 7).find((fifths) =>
    equals(fromSignature(key.mode, fifths).tonic, key.tonic),
  );
}

/** How many perfect fifths a mode's tonic lies above the tonic of the major key with the same signature. */
function tonicFifthsAboveMajor(mode: Mode): number {
  switch (mode) {
    case "Lydian":
      return -1;
    case "Major":
      return 0;
    case "Ionian":
      return 0;
    case "Mixolydian":
      return 1;
    case "Dorian":
      return 2;
    case "Minor":
      return 3;
    case "Aeolian":
      return 3;
    case "Phrygian":
      return 4;
    case "Locrian":
      return 5;
  }
}

/** The note a number of perfect fifths above C, counting downwards for negative numbers. */
function spellingOnLineOfFifths(fifths: number): Spelling {
  const letters = ["F", "C", "G", "D", "A", "E", "B"] as const;
  const position = fifths + 1;
  return {
    letter: letters[modBy(7, position)] ?? "C",
    alteration: floorDivide(position, 7),
  };
}

function floorDivide(dividend: number, divisor: number): number {
  return Math.floor(dividend / divisor);
}

/** Encodes a choice as `"none"` or an object such as `{ "letter": "F", "alteration": 1, "mode": "major" }`. */
export function encodeChosen(chosen: ChosenKey): Json {
  if (chosen.kind === "ChoseNoKey") return "none";
  return {
    letter: letterName(chosen.tonic.letter),
    alteration: chosen.tonic.alteration,
    mode: KeySignature.modeToString(chosen.mode),
  };
}

const letterDecoder: D.Decoder<Letter> = D.andThen(
  (text: string): D.Decoder<Letter> => {
    const letter = allLetters.find(
      (candidate) => letterName(candidate) === text,
    );
    return letter !== undefined
      ? D.succeed(letter)
      : D.fail(`Unknown letter: ${text}`);
  },
  D.string,
);

const allLetters = [
  "C",
  "D",
  "E",
  "F",
  "G",
  "A",
  "B",
] as const satisfies readonly Letter[];

const keyDecoder: D.Decoder<Key> = D.combine<Key>({
  tonic: D.combine<Spelling>({
    letter: D.field("letter", letterDecoder),
    alteration: D.field("alteration", D.int),
  }),
  mode: D.field("mode", KeySignature.modeDecoder),
});

export const chosenDecoder: D.Decoder<ChosenKey> = D.oneOf<ChosenKey>([
  D.andThen(
    (text: string): D.Decoder<ChosenKey> =>
      text === "none"
        ? D.succeed({ kind: "ChoseNoKey" })
        : D.fail(`Unknown key choice: ${text}`),
    D.string,
  ),
  D.map((key): ChosenKey => ({ kind: "ChoseKey", ...key }), keyDecoder),
]);
