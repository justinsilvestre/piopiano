/** The printed details of notes and staves: how a note is written, beyond the key it sounds. */
import { z } from "zod";
import { lookup } from "#core/schema.ts";

/** A written pitch: its letter from "A" to "G" and the sharps (positive) or flats (negative) applied to that letter. */
export type Spelling = Readonly<{
  letter: string;
  alter: number;
}>;

/** The notated type of a note or rest as printed, independent of ties and dots. */
export type NoteValue =
  | "Whole"
  | "Half"
  | "Quarter"
  | "Eighth"
  | "Sixteenth"
  | "ThirtySecond"
  | "OtherValue";

export type Articulation = "Staccato" | "Tenuto" | "Accent" | "Fermata";

/** An ornament on a note. `GraceNotes` marks a note that is preceded by grace notes. */
export type Ornament = "Trill" | "Mordent" | "Turn" | "GraceNotes";

export type Clef = "Treble" | "Bass" | "OtherClef";

export const spellingSchema = z.object({
  letter: z.string(),
  alter: z.int(),
}) satisfies z.ZodType<Spelling>;

/** Decodes a note value; a value this app does not name decodes as `OtherValue`. */
export const noteValueSchema = z.string().transform((text): NoteValue => {
  switch (text) {
    case "whole":
      return "Whole";
    case "half":
      return "Half";
    case "quarter":
      return "Quarter";
    case "eighth":
      return "Eighth";
    case "16th":
      return "Sixteenth";
    case "32nd":
      return "ThirtySecond";
    default:
      return "OtherValue";
  }
});

export const articulationSchema = lookup({
  staccato: "Staccato",
  tenuto: "Tenuto",
  accent: "Accent",
  fermata: "Fermata",
}) satisfies z.ZodType<Articulation>;

export const ornamentSchema = lookup({
  trill: "Trill",
  mordent: "Mordent",
  turn: "Turn",
  grace: "GraceNotes",
}) satisfies z.ZodType<Ornament>;

/** Decodes a clef; a clef other than treble or bass decodes as `OtherClef`. */
export const clefSchema = z.string().transform((text): Clef => {
  switch (text) {
    case "treble":
      return "Treble";
    case "bass":
      return "Bass";
    default:
      return "OtherClef";
  }
});
