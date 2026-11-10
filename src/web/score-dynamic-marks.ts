import type { MusicSheet } from "opensheetmusicdisplay";

/** The dynamics that set a loudness, from pp to ff; accents such as sf and fp do not match. */
const LOUDNESS_LEVEL = /^(p+|mp|mf|f+)$/;

/** The sheet's number for a crescendo among continuous dynamics, which the library does not export by name. */
const CRESCENDO = 0;

type Expression =
  MusicSheet["SourceMeasures"][number]["StaffLinkedExpressions"][number][number];

/**
 * Lists the positions, in whole notes from the score's start, of the dynamics that set a new loudness and of the crescendos that begin.
 * A loudness marked again on the same staff without a change in between is left out, and so are diminuendos,
 * since they often close a phrase rather than open one.
 */
export function dynamicMarks(sheet: MusicSheet): number[] {
  const loudnessByStaff = new Map<number, string>();
  return sheet.SourceMeasures.flatMap((measure) =>
    measure.StaffLinkedExpressions.flat()
      .filter((expression) => isNewMark(expression, loudnessByStaff))
      .map((expression) => expression.AbsoluteTimestamp.RealValue),
  );
}

/** Whether an expression sets a loudness other than its staff's last, or begins a crescendo; records the loudness it sets. */
function isNewMark(
  expression: Expression,
  loudnessByStaff: Map<number, string>,
): boolean {
  const loudness = expression.InstantaneousDynamic?.DynamicExpression ?? "";
  if (LOUDNESS_LEVEL.test(loudness)) {
    const isNew = loudnessByStaff.get(expression.StaffNumber) !== loudness;
    loudnessByStaff.set(expression.StaffNumber, loudness);
    return isNew;
  }
  return expression.StartingContinuousDynamic?.DynamicType === CRESCENDO;
}
