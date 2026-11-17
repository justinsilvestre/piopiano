/**
 * The passage of a piece from the user's library that the analysis screen works out: the piece heard as written from its first measure,
 * each written measure once, the last of a set of endings, and no repeats, up to a limit for long pieces.
 */
import type { PreparedPassage } from "#state/harmonicAnalysis/preparedPassage.ts";
import { isPickup, type Measure } from "#state/score/measure.ts";
import {
  measureSpansByNumber,
  type NumberedMeasure,
  numberedMeasuresOf,
} from "#state/score/numberedMeasures.ts";
import type { Step } from "#state/score/step.ts";
import { writtenOrderOf } from "#state/score/writtenOrder.ts";

/**
 * The most notes and chords the analysis hears in one piece.
 * The engine's work grows faster than the music heard, and what it holds after each note holds everything heard before,
 * so a long piece takes minutes and much memory. Measured in the browser on the development machine,
 * the 500 notes and chords of the first 37 measures of Mozart's Sonata K. 545 take about 20 seconds,
 * the densest of the pieces measured, so that any piece within the limit is worked out in about half a minute or less.
 */
export const MOST_EVENTS_HEARD = 500;

export type PieceScore = Readonly<{
  musicXml: string;
  steps: readonly Step[];
  measures: readonly Measure[];
}>;

/** The passage to analyse, and the number of the piece's last measure, which lies beyond the passage when the piece is longer than the limit. */
export type PiecePassage = Readonly<{
  passage: PreparedPassage;
  lastMeasureOfPiece: number;
}>;

/** A step with the index it has in the score as the screen draws it, which survives the renumbering of the written order. */
type Tagged = Step & Readonly<{ scoreStep: number }>;

/** The passage of the piece to analyse: its measures in written order, as many whole measures from the first as hold at most `mostEvents` steps. */
export function piecePassageOf(
  piece: Readonly<{ id: string; title: string; composer: string }>,
  score: PieceScore,
  mostEvents: number,
): PiecePassage {
  const tagged = score.steps.map((step) => ({
    ...step,
    scoreStep: step.index,
  }));
  const written = writtenOrderOf(tagged, score.measures);
  const numbered = numberedMeasuresOf(
    written.measures,
    written.measures[0] !== undefined && isPickup(written.measures[0]),
  );
  const kept = measuresWithin(written.steps, numbered, mostEvents);
  const indices = new Set(kept.map((each) => each.index));
  const steps = written.steps
    .filter((step) => indices.has(step.measureIndex))
    .map((step, index) => ({ ...step, index }));
  const origin = steps[0]?.timestamp ?? 0;
  const spans = [...measureSpansByNumber(kept)];
  return {
    passage: {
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
    },
    lastMeasureOfPiece: numbered.at(-1)?.number ?? 1,
  };
}

/** The measures from the first whose steps together number at most `mostEvents`, keeping the first measure in any case. */
function measuresWithin(
  steps: readonly Step[],
  measures: readonly NumberedMeasure[],
  mostEvents: number,
): readonly NumberedMeasure[] {
  const counts = new Map<number, number>();
  for (const step of steps)
    counts.set(step.measureIndex, (counts.get(step.measureIndex) ?? 0) + 1);
  let total = 0;
  return measures.filter((measure, position) => {
    total += counts.get(measure.index) ?? 0;
    return position === 0 || total <= mostEvents;
  });
}
