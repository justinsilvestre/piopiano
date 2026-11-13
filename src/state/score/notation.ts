/** The printed details of notes and staves: how a note is written, beyond the key it sounds. */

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
