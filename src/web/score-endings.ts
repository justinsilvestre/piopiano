import type {
  RepetitionInstruction,
  SourceMeasure,
} from "opensheetmusicdisplay";
import {
  AlignmentType,
  RepetitionInstructionEnum,
} from "opensheetmusicdisplay";

const beginnings = [AlignmentType.Begin];
const closings = [AlignmentType.End, AlignmentType.Discontinue];

/**
 * Gives each measure the number of the first, second, or later ending it lies in, or null outside any ending.
 * An ending runs from the measure that begins it to the measure that closes it.
 * When the score never closes an ending before another ending or a repeated passage begins, it covers only its first measure.
 */
export function endingsOf(sources: SourceMeasure[]): (number | null)[] {
  const endings: (number | null)[] = sources.map(() => null);
  sources.forEach((measure, first) => {
    const begun = endingInstruction(
      measure.FirstRepetitionInstructions,
      beginnings,
    );
    if (!begun) return;
    const last = closingIndex(sources, first);
    endings.fill(begun.endingIndices[0] ?? 1, first, last + 1);
  });
  return endings;
}

function closingIndex(sources: SourceMeasure[], first: number): number {
  for (let index = first; index < sources.length; index++) {
    const measure = sources[index] as SourceMeasure;
    if (index > first && beginsPassage(measure)) break;
    if (endingInstruction(measure.LastRepetitionInstructions, closings)) {
      return index;
    }
  }
  return first;
}

function beginsPassage(measure: SourceMeasure): boolean {
  return (
    measure.beginsWithLineRepetition() ||
    endingInstruction(measure.FirstRepetitionInstructions, beginnings) !==
      undefined
  );
}

function endingInstruction(
  instructions: RepetitionInstruction[],
  alignments: AlignmentType[],
) {
  return instructions.find(
    (instruction) =>
      instruction.type === RepetitionInstructionEnum.Ending &&
      alignments.includes(instruction.alignment),
  );
}
