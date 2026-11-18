/**
 * The passage of a piece from the user's library that the analysis screen works out: the piece heard as written from its first measure,
 * each written measure once, the last of a set of endings, and no repeats.
 */
import type { PreparedPassage } from "#state/harmonicAnalysis/preparedPassage.ts";
import { isPickup, type Measure } from "#state/score/measure.ts";
import {
  measureSpansByNumber,
  numberedMeasuresOf,
} from "#state/score/numberedMeasures.ts";
import type { Step } from "#state/score/step.ts";
import { writtenOrderOf } from "#state/score/writtenOrder.ts";

export type PieceScore = Readonly<{
  musicXml: string;
  steps: readonly Step[];
  measures: readonly Measure[];
}>;

/** A step with the index it has in the score as the screen draws it, which survives the renumbering of the written order. */
type Tagged = Step & Readonly<{ scoreStep: number }>;

/** The passage of the piece to analyse: all its measures in written order. */
export function piecePassageOf(
  piece: Readonly<{ id: string; title: string; composer: string }>,
  score: PieceScore,
): PreparedPassage {
  const tagged = score.steps.map((step) => ({
    ...step,
    scoreStep: step.index,
  }));
  const written = writtenOrderOf(tagged, score.measures);
  const numbered = numberedMeasuresOf(
    written.measures,
    written.measures[0] !== undefined && isPickup(written.measures[0]),
  );
  const steps = written.steps.map((step, index) => ({ ...step, index }));
  const origin = steps[0]?.timestamp ?? 0;
  const spans = [...measureSpansByNumber(numbered)];
  return {
    name: piece.id,
    title: piece.title,
    composer: piece.composer,
    excerpt: `Measures ${spans[0]?.[0] ?? 1} to ${spans.at(-1)?.[0] ?? 1}`,
    musicXml: score.musicXml,
    steps,
    scoreSteps: steps.map((step) => (step as Tagged).scoreStep),
    measures: spans.map(([number, span]) => ({
      number,
      start: span.start - origin,
      length: span.length,
    })),
    experts: [],
  };
}
