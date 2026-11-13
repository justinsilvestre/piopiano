/** The key signature written in a score, and the mode the score states for it, if any. */
import { z } from "zod";
import { lookup, nullable } from "#core/schema.ts";

/** `fifths` counts sharps when positive and flats when negative. */
export type KeySignature = Readonly<{
  fifths: number;
  mode: Mode | undefined;
}>;

export type Mode =
  | "Major"
  | "Minor"
  | "Dorian"
  | "Phrygian"
  | "Lydian"
  | "Mixolydian"
  | "Aeolian"
  | "Ionian"
  | "Locrian";

/** The signature of a score that writes none: no sharps or flats, and no stated mode. */
export const none = {
  fifths: 0,
  mode: undefined,
} satisfies KeySignature;

export function modeToString(mode: Mode): string {
  switch (mode) {
    case "Major":
      return "major";
    case "Minor":
      return "minor";
    case "Dorian":
      return "dorian";
    case "Phrygian":
      return "phrygian";
    case "Lydian":
      return "lydian";
    case "Mixolydian":
      return "mixolydian";
    case "Aeolian":
      return "aeolian";
    case "Ionian":
      return "ionian";
    case "Locrian":
      return "locrian";
  }
}

/** Reads a mode by its MusicXML name, such as "major" or "dorian". */
export const modeSchema = lookup({
  major: "Major",
  minor: "Minor",
  dorian: "Dorian",
  phrygian: "Phrygian",
  lydian: "Lydian",
  mixolydian: "Mixolydian",
  aeolian: "Aeolian",
  ionian: "Ionian",
  locrian: "Locrian",
}) satisfies z.ZodType<Mode>;

export const schema = z.object({
  fifths: z.int(),
  mode: nullable(modeSchema),
}) satisfies z.ZodType<KeySignature>;
