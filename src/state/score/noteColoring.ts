/**
 * The colors a score's notes are drawn in when note colors are on.
 * Each note glows in the color of its scale degree, or with fixed do of its letter name.
 * A sharp leans toward the degree above and a flat toward the degree below, so a raised note carries a cue in the next degree's color and a lowered note one in the previous degree's.
 * A note that sounds as the next natural note, such as E sharp or a double sharp, glows in that note's color instead.
 * Each written accidental sign, and each sign of a key signature, is filled with a lighter shade of the color of the note it belongs to.
 */

import { modBy } from "#core/basics.ts";
import { darkerThan, lightened, mixedWithWhite, vivid } from "#core/color.ts";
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

/** How one note is colored. */
export type NoteLook = Readonly<{
  /** The color glowing behind the note head. */
  glow: string;
  /** Where the glow sits: around the head, or where the note one letter above or below would be written. */
  glowAt: GlowPlace;
  /** The color of the thin line between the head and its glow. */
  paleLine: string;
  /** The color of the thin line drawn along the edge of the head itself. */
  headOutline: string;
  /** What marks the note as raised or lowered a half step. */
  cue: Cue | undefined;
  /** The color filling the sign of the note's written accidental. */
  accidentalFill: string | undefined;
}>;

export type GlowPlace = "Head" | "NoteAbove" | "NoteBelow";

/** A raised note's cue leans toward the note above, a lowered note's toward the note below, each in its own finished color. */
export type Cue = Readonly<{ kind: "Sharp" | "Flat"; color: string }>;

/** How far the pale line's color is mixed toward white. */
const PALE_LINE_WHITE = 0.8;
/** How far the head outline's color is mixed toward white. */
const HEAD_OUTLINE_WHITE = 0.15;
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
  const own = colorAt(coloring, slot);
  const sounding = soundingStep(spelling);
  const glow = colorAt(coloring, slot + sounding);
  return {
    glow,
    glowAt: Math.abs(spelling.alteration) >= 2 ? placeOf(sounding) : "Head",
    paleLine: mixedWithWhite(glow, PALE_LINE_WHITE),
    headOutline: mixedWithWhite(glow, HEAD_OUTLINE_WHITE),
    cue: sounding === 0 ? cueOf(coloring, slot, spelling) : undefined,
    accidentalFill: written === undefined ? undefined : lightened(own),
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
      lightened(colorAt(coloring, slotOf(coloring, letter, signature))),
    );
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

/**
 * How many letters above or below its own the note sounds as a natural note: a double sharp or flat always does,
 * and so do E sharp, B sharp, F flat and C flat, which lie a half step from the next letter.
 */
function soundingStep({ letter, alteration }: Spelling): number {
  if (Math.abs(alteration) >= 2) return Math.sign(alteration);
  if (alteration === 1 && (letter === "E" || letter === "B")) return 1;
  if (alteration === -1 && (letter === "F" || letter === "C")) return -1;
  return 0;
}

function placeOf(step: number): GlowPlace {
  return step > 0 ? "NoteAbove" : "NoteBelow";
}

function cueOf(
  coloring: NoteColoring,
  slot: number,
  { alteration }: Spelling,
): Cue | undefined {
  if (alteration === 1)
    return { kind: "Sharp", color: vivid(colorAt(coloring, slot + 1)) };
  if (alteration === -1)
    return {
      kind: "Flat",
      color: darkerThan(colorAt(coloring, slot - 1), colorAt(coloring, slot)),
    };
  return undefined;
}
