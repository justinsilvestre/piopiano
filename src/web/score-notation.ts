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

/** The notated type of a note or rest as printed, independent of ties and dots. */
export type NoteValue =
  | "whole"
  | "half"
  | "quarter"
  | "eighth"
  | "16th"
  | "32nd"
  | "other";
export type Articulation = "staccato" | "tenuto" | "accent" | "fermata";
/** An ornament on a note; `grace` marks a note preceded by grace notes. */
export type Ornament = "trill" | "mordent" | "turn" | "grace";
export type Clef = "treble" | "bass" | "other";
/** A written pitch: its letter from A to G and the sharps (positive) or flats (negative) applied to it. */
export type Spelling = { letter: string; alter: number };

const NOTE_VALUES = new Map<NoteType, NoteValue>([
  [NoteType.WHOLE, "whole"],
  [NoteType.HALF, "half"],
  [NoteType.QUARTER, "quarter"],
  [NoteType.EIGHTH, "eighth"],
  [NoteType._16th, "16th"],
  [NoteType._32nd, "32nd"],
]);

const ARTICULATIONS = new Map<ArticulationEnum, Articulation[]>([
  [ArticulationEnum.staccato, ["staccato"]],
  [ArticulationEnum.staccatissimo, ["staccato"]],
  [ArticulationEnum.tenuto, ["tenuto"]],
  [ArticulationEnum.detachedlegato, ["tenuto", "staccato"]],
  [ArticulationEnum.accent, ["accent"]],
  [ArticulationEnum.strongaccent, ["accent"]],
  [ArticulationEnum.fermata, ["fermata"]],
  [ArticulationEnum.invertedfermata, ["fermata"]],
]);

const ORNAMENTS = new Map<OrnamentEnum, Ornament>([
  [OrnamentEnum.Trill, "trill"],
  [OrnamentEnum.Turn, "turn"],
  [OrnamentEnum.InvertedTurn, "turn"],
  [OrnamentEnum.DelayedTurn, "turn"],
  [OrnamentEnum.DelayedInvertedTurn, "turn"],
  [OrnamentEnum.Mordent, "mordent"],
  [OrnamentEnum.InvertedMordent, "mordent"],
]);

export function noteValueOf(type: NoteType): NoteValue {
  return NOTE_VALUES.get(type) ?? "other";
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

/** The ornament on a voice entry, or `grace` when grace notes in the same voice lead into it. */
export function ornamentOf(entry: VoiceEntry): Ornament | null {
  const ornament = entry.OrnamentContainer?.GetOrnament;
  if (ornament !== undefined) return ORNAMENTS.get(ornament) ?? null;
  return isPrecededByGraceNotes(entry) ? "grace" : null;
}

function isPrecededByGraceNotes(entry: VoiceEntry): boolean {
  const neighbors = entry.ParentSourceStaffEntry?.VoiceEntries ?? [];
  return neighbors.some(
    (other) =>
      other.IsGrace &&
      !other.GraceAfterMainNote &&
      other.ParentVoice === entry.ParentVoice,
  );
}

/** Classifies a clef: a G clef on the second line is treble and an F clef on the fourth line is bass. */
export function clefOf(instruction: ClefInstruction): Clef {
  if (instruction.ClefType === ClefEnum.G && instruction.Line === 2)
    return "treble";
  if (instruction.ClefType === ClefEnum.F && instruction.Line === 4)
    return "bass";
  return "other";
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
