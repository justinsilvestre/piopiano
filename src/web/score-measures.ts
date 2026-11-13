import type { KeyInstruction, MusicSheet } from "opensheetmusicdisplay";
import { KeyEnum } from "opensheetmusicdisplay";
import type { KeySignature, Mode } from "#state/score/keySignature.ts";
import type { Barline, Measure } from "#state/score/measure.ts";
import { endingsOf } from "#web/score-endings.ts";

const MODES = new Map<KeyEnum, Mode>([
  [KeyEnum.major, "Major"],
  [KeyEnum.minor, "Minor"],
  [KeyEnum.dorian, "Dorian"],
  [KeyEnum.phrygian, "Phrygian"],
  [KeyEnum.lydian, "Lydian"],
  [KeyEnum.mixolydian, "Mixolydian"],
  [KeyEnum.aeolian, "Aeolian"],
  [KeyEnum.ionian, "Ionian"],
  [KeyEnum.locrian, "Locrian"],
]);

/** Lists the measures of the sheet in written order, with the key signature of its first staff. */
export function extractMeasures(
  sheet: MusicSheet,
  staffIndex: number,
): Measure[] {
  const sources = sheet.SourceMeasures;
  const endings = endingsOf(sources);
  let keySignature: KeySignature = { fifths: 0, mode: undefined };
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
      ending: endings[index] ?? undefined,
    };
  });
}

export function keySignatureOf(instruction: KeyInstruction): KeySignature {
  return { fifths: instruction.Key, mode: MODES.get(instruction.Mode) };
}

/** Classifies a MusicXML `bar-style` value. */
export function barlineOf(style: string | undefined): Barline {
  switch (style) {
    case "light-light":
    case "heavy-heavy":
    case "heavy-light":
      return "Double";
    case "light-heavy":
      return "Final";
    default:
      return "Single";
  }
}
