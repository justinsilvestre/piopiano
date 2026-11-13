/** The key signature written in a score, and the mode the score states for it, if any. */
import * as D from "#core/decode.ts";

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

/** Decodes a mode by its MusicXML name, such as "major" or "dorian". */
export const modeDecoder: D.Decoder<Mode> = D.andThen(
  (text: string): D.Decoder<Mode> => {
    const mode = allModes.find((candidate) => modeToString(candidate) === text);
    return mode !== undefined
      ? D.succeed(mode)
      : D.fail(`Unknown mode: ${text}`);
  },
  D.string,
);

export const decoder: D.Decoder<KeySignature> = D.combine<KeySignature>({
  fifths: D.field("fifths", D.int),
  mode: D.field("mode", D.nullable(modeDecoder)),
});

const allModes = [
  "Major",
  "Minor",
  "Dorian",
  "Phrygian",
  "Lydian",
  "Mixolydian",
  "Aeolian",
  "Ionian",
  "Locrian",
] as const satisfies readonly Mode[];
