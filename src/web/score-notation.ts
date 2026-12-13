import {
  ArticulationEnum,
  ClefEnum,
  type ClefInstruction,
  type MusicSheet,
  NoteEnum,
  NoteType,
  OrnamentEnum,
  type Pitch,
  type VoiceEntry,
} from "opensheetmusicdisplay";
import type {
  Articulation,
  Clef,
  NoteValue,
  Ornament,
  Spelling,
} from "#state/score/notation.ts";

const NOTE_VALUES = new Map<NoteType, NoteValue>([
  [NoteType.WHOLE, "Whole"],
  [NoteType.HALF, "Half"],
  [NoteType.QUARTER, "Quarter"],
  [NoteType.EIGHTH, "Eighth"],
  [NoteType._16th, "Sixteenth"],
  [NoteType._32nd, "ThirtySecond"],
]);

const ARTICULATIONS = new Map<ArticulationEnum, Articulation[]>([
  [ArticulationEnum.staccato, ["Staccato"]],
  [ArticulationEnum.staccatissimo, ["Staccato"]],
  [ArticulationEnum.tenuto, ["Tenuto"]],
  [ArticulationEnum.detachedlegato, ["Tenuto", "Staccato"]],
  [ArticulationEnum.accent, ["Accent"]],
  [ArticulationEnum.strongaccent, ["Accent"]],
  [ArticulationEnum.fermata, ["Fermata"]],
  [ArticulationEnum.invertedfermata, ["Fermata"]],
]);

const ORNAMENTS = new Map<OrnamentEnum, Ornament>([
  [OrnamentEnum.Trill, "Trill"],
  [OrnamentEnum.Turn, "Turn"],
  [OrnamentEnum.InvertedTurn, "Turn"],
  [OrnamentEnum.DelayedTurn, "Turn"],
  [OrnamentEnum.DelayedInvertedTurn, "Turn"],
  [OrnamentEnum.Mordent, "LowerMordent"],
  [OrnamentEnum.InvertedMordent, "UpperMordent"],
]);

export function noteValueOf(type: NoteType): NoteValue {
  return NOTE_VALUES.get(type) ?? "OtherValue";
}

export function spellingOf(pitch: Pitch): Spelling {
  return {
    letter: NoteEnum[pitch.FundamentalNote] ?? "C",
    alter: Math.round(pitch.AccidentalHalfTones),
  };
}

/** The articulations marked on a voice entry, each listed once. */
export function articulationsOf(entry: VoiceEntry): Articulation[] {
  const marks = entry.Articulations.flatMap(
    (articulation) => ARTICULATIONS.get(articulation.articulationEnum) ?? [],
  );
  return [...new Set(marks)];
}

/** The ornament on a voice entry, or `GraceNotes` when grace notes in the same voice lead into it. */
export function ornamentOf(entry: VoiceEntry): Ornament | undefined {
  const ornament = entry.OrnamentContainer?.GetOrnament;
  if (ornament !== undefined) return ORNAMENTS.get(ornament);
  return graceEntriesOf(entry).some((grace) => !grace.GraceAfterMainNote)
    ? "GraceNotes"
    : undefined;
}

/**
 * The grace notes in the same voice that ornament a voice entry: those written just before it,
 * and those written after it at the end of its measure.
 */
export function graceEntriesOf(entry: VoiceEntry): VoiceEntry[] {
  const neighbors = entry.ParentSourceStaffEntry?.VoiceEntries ?? [];
  return neighbors.filter(
    (other) => other.IsGrace && other.ParentVoice === entry.ParentVoice,
  );
}

/** Classifies a clef: a G clef on the second line is treble and an F clef on the fourth line is bass. */
export function clefOf(instruction: ClefInstruction): Clef {
  if (instruction.ClefType === ClefEnum.G && instruction.Line === 2)
    return "Treble";
  if (instruction.ClefType === ClefEnum.F && instruction.Line === 4)
    return "Bass";
  return "OtherClef";
}

/** An octave sign (8va, 8vb, 15ma, 15mb) over a staff, from where it starts to the last position it covers. */
export type OctaveSign = {
  staffIndex: number;
  start: number;
  end: number;
  octaves: number;
};

/** OSMD does not export its octave sign enum; these are its values for 8va, 8vb, 15ma, and 15mb. */
const OCTAVES = new Map<number, number>([
  [0, 1],
  [1, -1],
  [2, 2],
  [3, -2],
]);

/**
 * The octave signs of a sheet, with positions in whole notes from the start of the piece.
 * A sign that is never closed lasts to the end of its measure.
 */
export function octaveSignsOf(sheet: MusicSheet): OctaveSign[] {
  return sheet.SourceMeasures.flatMap((measure) =>
    measure.StaffLinkedExpressions.flatMap((expressions, staffIndex) =>
      expressions.flatMap((expression) => {
        const sign = expression.OctaveShiftStart;
        const octaves = sign ? OCTAVES.get(sign.Type) : undefined;
        if (!sign || octaves === undefined) return [];
        return [
          {
            staffIndex,
            octaves,
            start: sign.ParentStartMultiExpression.AbsoluteTimestamp.RealValue,
            end:
              sign.ParentEndMultiExpression?.AbsoluteTimestamp.RealValue ??
              measure.AbsoluteTimestamp.RealValue + measure.Duration.RealValue,
          },
        ];
      }),
    ),
  );
}

/** How many octaves the signs move a note on a staff at a position, or 0 when none covers it. */
export function octaveShiftAt(
  signs: OctaveSign[],
  staffIndex: number,
  timestamp: number,
): number {
  const sign = signs.find(
    (candidate) =>
      candidate.staffIndex === staffIndex &&
      candidate.start <= timestamp + 1e-9 &&
      timestamp <= candidate.end + 1e-9,
  );
  return sign?.octaves ?? 0;
}
