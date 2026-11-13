/** The printed details of notes and staves: how a note is written, beyond the key it sounds. */
import * as D from "#core/decode.ts";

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

export const spellingDecoder: D.Decoder<Spelling> = D.combine<Spelling>({
  letter: D.field("letter", D.string),
  alter: D.field("alter", D.int),
});

/** Decodes a note value; a value this app does not name decodes as `OtherValue`. */
export const noteValueDecoder: D.Decoder<NoteValue> = D.map(
  (text: string): NoteValue => {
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
  },
  D.string,
);

export const articulationDecoder: D.Decoder<Articulation> = D.andThen(
  (text: string): D.Decoder<Articulation> => {
    switch (text) {
      case "staccato":
        return D.succeed("Staccato");
      case "tenuto":
        return D.succeed("Tenuto");
      case "accent":
        return D.succeed("Accent");
      case "fermata":
        return D.succeed("Fermata");
      default:
        return D.fail(`Unknown articulation: ${text}`);
    }
  },
  D.string,
);

export const ornamentDecoder: D.Decoder<Ornament> = D.andThen(
  (text: string): D.Decoder<Ornament> => {
    switch (text) {
      case "trill":
        return D.succeed("Trill");
      case "mordent":
        return D.succeed("Mordent");
      case "turn":
        return D.succeed("Turn");
      case "grace":
        return D.succeed("GraceNotes");
      default:
        return D.fail(`Unknown ornament: ${text}`);
    }
  },
  D.string,
);

/** Decodes a clef; a clef other than treble or bass decodes as `OtherClef`. */
export const clefDecoder: D.Decoder<Clef> = D.map((text: string): Clef => {
  switch (text) {
    case "treble":
      return "Treble";
    case "bass":
      return "Bass";
    default:
      return "OtherClef";
  }
}, D.string);
