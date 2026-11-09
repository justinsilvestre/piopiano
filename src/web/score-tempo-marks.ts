import type { MusicSheet, SourceMeasure } from "opensheetmusicdisplay";

type TempoExpression = SourceMeasure["TempoExpressions"][number];

/**
 * Words that change the tempo without naming a speed, such as rit., rall., accel., and a tempo.
 * The sheet recognizes most of these as tempo directions, but keeps some, such as "rall.", only as plain text.
 */
export const TEMPO_WORDS =
  /\b(rit|rall|accel|allarg|stringendo|a tempo|tempo (i|1|primo)\b)/i;

/**
 * Lists the positions, in whole notes from the score's start, of the directions that change the tempo without naming a speed.
 * A direction that names a speed shows instead in the tempo of the steps that follow it.
 */
export function tempoChangeMarks(sheet: MusicSheet): number[] {
  return sheet.SourceMeasures.flatMap((measure) => [
    ...measure.TempoExpressions.filter(namesNoSpeed).map(
      (tempo) => tempo.AbsoluteTimestamp.RealValue,
    ),
    ...measure.StaffLinkedExpressions.flat()
      .filter((expression) =>
        expression.UnknownList.some((text) => TEMPO_WORDS.test(text.Label)),
      )
      .map((expression) => expression.AbsoluteTimestamp.RealValue),
  ]);
}

function namesNoSpeed(tempo: TempoExpression): boolean {
  return (
    Boolean(tempo.InstantaneousTempo || tempo.ContinuousTempo) &&
    !(tempo.PlaybackTempoInBpm > 0) &&
    !(tempo.InstantaneousTempo?.TempoInBpm > 0)
  );
}
