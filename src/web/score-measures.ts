import type { KeyInstruction, MusicSheet } from "opensheetmusicdisplay";
import { KeyEnum } from "opensheetmusicdisplay";
import { endingsOf } from "#web/score-endings.ts";

/** The key signature in effect, as sharps (positive) or flats (negative), and the mode when the score states one. */
export type KeySignature = { fifths: number; mode: string | null };

/** How a measure's closing barline is drawn: a single line, two thin lines, or the thin and thick lines that end a piece. */
export type Barline = "single" | "double" | "final";

/**
 * A measure as written in the score, before repeats are expanded.
 * `index` is its position in the score, from 0, and `number` the number printed for it.
 * `start` and `length` are in whole notes; `length` is the measure's actual length, so a pickup is shorter than its time signature.
 * `ending` is the number of the first, second, or later ending the measure lies in, or null outside any ending.
 */
export type WrittenMeasure = {
  index: number;
  number: number;
  start: number;
  length: number;
  timeSignature: { beats: number; beatType: number };
  keySignature: KeySignature;
  barline: Barline;
  startsRepeat: boolean;
  endsRepeat: boolean;
  ending: number | null;
};

/** Lists the measures of the sheet in written order, with the key signature of its first staff. */
export function extractMeasures(
  sheet: MusicSheet,
  staffIndex: number,
): WrittenMeasure[] {
  const sources = sheet.SourceMeasures;
  const endings = endingsOf(sources);
  let keySignature: KeySignature = { fifths: 0, mode: null };
  return sources.map((measure, index) => {
    const instruction = measure.getKeyInstruction(staffIndex);
    if (instruction) keySignature = keySignatureOf(instruction);
    const start = measure.AbsoluteTimestamp.RealValue;
    const next = sources[index + 1];
    const signature = measure.ActiveTimeSignature;
    return {
      index,
      number: measure.MeasureNumber,
      start,
      length: next
        ? next.AbsoluteTimestamp.RealValue - start
        : measure.Duration.RealValue,
      timeSignature: {
        beats: signature?.Numerator || 4,
        beatType: signature?.Denominator || 4,
      },
      keySignature,
      barline: barlineOf(measure.endingBarStyleXml),
      startsRepeat: measure.beginsWithLineRepetition(),
      endsRepeat: measure.endsWithLineRepetition(),
      ending: endings[index] ?? null,
    };
  });
}

export function keySignatureOf(instruction: KeyInstruction): KeySignature {
  const mode = instruction.Mode;
  return {
    fifths: instruction.Key,
    mode: mode === KeyEnum.none ? null : KeyEnum[mode],
  };
}

/** Classifies a MusicXML `bar-style` value. */
export function barlineOf(style: string | undefined): Barline {
  switch (style) {
    case "light-light":
    case "heavy-heavy":
    case "heavy-light":
      return "double";
    case "light-heavy":
      return "final";
    default:
      return "single";
  }
}
