/**
 * The colors a score's notes are drawn in when note colors are on.
 * Each note head takes the color of its scale degree, or with fixed do of its letter name.
 * A sharp leans toward the degree above and a flat toward the degree below, so a sharp sign is filled with the next degree's color and a flat sign with the previous one's.
 * A natural sign is filled with its note's own color.
 * Every note head has a thin black outline, except a note that the key signature raises or lowers, which is outlined in the color of the degree it leans toward.
 */

import { modBy } from "#core/basics.ts";
import { lightened } from "#core/color.ts";
import type { Basis, Coloring, Staves } from "#state/noteColors.ts";
import * as NoteColors from "#state/noteColors.ts";
import type { Key, Letter, Spelling } from "#state/score/key.ts";
import * as KeyModule from "#state/score/key.ts";
import type { KeySignature, Mode } from "#state/score/keySignature.ts";
import * as KeySignatureModule from "#state/score/keySignature.ts";

/**
 * What decides a score's note colors: seven colors, by scale degree from the tonic or by letter name from C, the staves they are drawn on,
 * and for scale degrees, the mode of the piece's key and how many fifths its tonic lies above the one its signature implies.
 * Without a mode, degrees count from the tonic each key signature implies in the mode it states, or else in major.
 */
export type NoteColoring = Readonly<{
  colors: readonly string[];
  basis: Basis;
  staves: Staves;
  mode: Mode | undefined;
  fifthsAboveSignature: number;
}>;

/** An accidental sign written before a note head. */
export type WrittenAccidental =
  | "Sharp"
  | "Flat"
  | "Natural"
  | "DoubleSharp"
  | "DoubleFlat";

/** The colors of one note: its head, its outline, and the fill of its written accidental. */
export type NoteLook = Readonly<{
  head: string;
  outline: string;
  accidentalFill: string | undefined;
}>;

/** The outline of a note that the key signature leaves as it is. */
export const PLAIN_OUTLINE = "#000000";

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;
const SHARPS_ORDER = ["F", "C", "G", "D", "A", "E", "B"] as const;
const FLATS_ORDER = ["B", "E", "A", "D", "G", "C", "F"] as const;

/** The coloring of a piece in its key, or, when it has none, in the keys its signatures imply. */
export function forPiece(
  { colors, basis, staves }: Coloring,
  key: Key | undefined,
  firstSignature: KeySignature,
): NoteColoring {
  const keyFifths = key && KeyModule.signatureOf(key);
  return {
    colors,
    basis,
    staves,
    mode: key?.mode,
    fifthsAboveSignature:
      keyFifths === undefined ? 0 : keyFifths - firstSignature.fifths,
  };
}

/** The coloring of a score without a key of its own, counted from the keys its signatures imply, or undefined when note colors are off. */
export function inSignatureKeys(
  noteColors: NoteColors.NoteColors,
): NoteColoring | undefined {
  const coloring = NoteColors.coloringToDraw(noteColors);
  return coloring && forPiece(coloring, undefined, KeySignatureModule.none);
}

/** The colors of a note written under a key signature. */
export function noteLook(
  coloring: NoteColoring,
  spelling: Spelling,
  written: WrittenAccidental | undefined,
  signature: KeySignature,
): NoteLook {
  const slot = slotOf(coloring, spelling.letter, signature);
  const fromSignature = signatureAlteration(spelling.letter, signature.fifths);
  const isAlteredBySignature =
    fromSignature !== 0 && spelling.alteration === fromSignature;
  return {
    head: colorAt(coloring, slot),
    outline: isAlteredBySignature
      ? colorAt(coloring, slot + Math.sign(fromSignature))
      : PLAIN_OUTLINE,
    accidentalFill:
      written === undefined
        ? undefined
        : lightened(colorAt(coloring, slot + accidentalLean(written))),
  };
}

/** The fills of a key signature's signs, in the order they are written. */
export function signatureFills(
  coloring: NoteColoring,
  signature: KeySignature,
): string[] {
  const { fifths } = signature;
  const letters = fifths >= 0 ? SHARPS_ORDER : FLATS_ORDER;
  return letters
    .slice(0, Math.abs(fifths))
    .map((letter) =>
      lightened(
        colorAt(
          coloring,
          slotOf(coloring, letter, signature) + Math.sign(fifths),
        ),
      ),
    );
}

/** How many semitones a key signature raises (positive) or lowers (negative) a letter. */
export function signatureAlteration(letter: Letter, fifths: number): number {
  if (fifths > 0) return SHARPS_ORDER.indexOf(letter) < fifths ? 1 : 0;
  if (fifths < 0) return FLATS_ORDER.indexOf(letter) < -fifths ? -1 : 0;
  return 0;
}

/** The position of a letter's color among the seven, under a key signature. */
function slotOf(
  coloring: NoteColoring,
  letter: Letter,
  signature: KeySignature,
): number {
  const first =
    coloring.basis === "FixedDo"
      ? "C"
      : KeyModule.fromSignature(
          coloring.mode ?? signature.mode ?? "Major",
          signature.fifths + coloring.fifthsAboveSignature,
        ).tonic.letter;
  return modBy(7, LETTERS.indexOf(letter) - LETTERS.indexOf(first));
}

function colorAt(coloring: NoteColoring, slot: number): string {
  return coloring.colors[modBy(7, slot)] ?? "#000000";
}

/** Which way a written accidental leans: toward the degree above, the degree below, or its own. */
function accidentalLean(written: WrittenAccidental): number {
  switch (written) {
    case "Sharp":
    case "DoubleSharp":
      return 1;
    case "Flat":
    case "DoubleFlat":
      return -1;
    case "Natural":
      return 0;
  }
}
