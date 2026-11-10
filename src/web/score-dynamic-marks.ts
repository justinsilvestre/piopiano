import type { MusicSheet } from "opensheetmusicdisplay";

/** The dynamics that set a new loudness, from pp to ff; accents such as sf and fp do not match. */
const LOUDNESS_LEVEL = /^(p+|mp|mf|f+)$/;

/** The sheet's number for a crescendo among continuous dynamics, which the library does not export by name. */
const CRESCENDO = 0;

/**
 * Lists the positions, in whole notes from the score's start, of the dynamics that set a new loudness and of the crescendos that begin.
 * Diminuendos are left out, since they often close a phrase rather than open one.
 */
export function dynamicMarks(sheet: MusicSheet): number[] {
  return sheet.SourceMeasures.flatMap((measure) =>
    measure.StaffLinkedExpressions.flat()
      .filter(
        (expression) =>
          LOUDNESS_LEVEL.test(
            expression.InstantaneousDynamic?.DynamicExpression ?? "",
          ) || expression.StartingContinuousDynamic?.DynamicType === CRESCENDO,
      )
      .map((expression) => expression.AbsoluteTimestamp.RealValue),
  );
}
