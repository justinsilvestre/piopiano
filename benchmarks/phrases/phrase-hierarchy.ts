/**
 * The expert's phrases and the engine's levels of grouping as hierarchies over the same frames, for McFee et al.'s L-measure (2017, §3.2.1).
 * The reference is the whole piece over the expert's phrases; the estimate is the whole piece over each level of the engine's grouping, from the top down,
 * each level its best path in hindsight. A level is a partition of the piece cut at every bound of its phrases: where each begins and where its goal arrives.
 * A level on whose best path the engine has no phrase is left out, since a partition into one segment would only repeat the whole piece.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import type { MeasureSpan } from "../references/place-labels.ts";
import { type TripleCounts, tripleCountsOf } from "./l-measure.ts";
import { bestPathAt, PHRASE_LEVELS } from "./phrase-levels.ts";
import type { PhraseBounds } from "./phrase-standing.ts";

/** Frames are a quarter of a measure each, so that a piece of a few hundred measures is counted at once and both meters of a set weigh alike. */
const FRAMES_PER_MEASURE = 4;

type Reading = Pick<Snapshot, "hypotheses" | "likelihoods">;

/** The triples of the expert's phrases and of the engine's levels as it hears them after the whole piece. */
export function phraseTripleCountsOf(
  references: readonly PhraseBounds[],
  last: Reading,
  onsets: readonly number[],
  spans: ReadonlyMap<number, MeasureSpan>,
): TripleCounts {
  const frames = framesOf(spans);
  const whole = frames.map(() => 0);
  const estimate = [...PHRASE_LEVELS]
    .reverse()
    .map((level) =>
      bestPathAt(last, level).flatMap(({ hypothesis, goal }) =>
        [hypothesis.start, goal].flatMap((event) =>
          event === undefined ? [] : (onsets[event] ?? []),
        ),
      ),
    )
    .filter((bounds) => bounds.length > 0)
    .map((bounds) => segmentsOf(bounds, frames));
  const reference = segmentsOf(
    references.flatMap((each) => [each.start ?? [], each.end].flat()),
    frames,
  );
  return tripleCountsOf([whole, reference], [whole, ...estimate]);
}

/** Where each frame begins, in whole notes, in order. */
export function framesOf(
  spans: ReadonlyMap<number, MeasureSpan>,
): readonly number[] {
  return [...spans.values()]
    .sort((one, other) => one.start - other.start)
    .flatMap((span) =>
      Array.from(
        { length: FRAMES_PER_MEASURE },
        (_, index) => span.start + (span.length * index) / FRAMES_PER_MEASURE,
      ),
    );
}

/** Each frame's segment, numbered by how many bounds lie at or before where the frame begins. */
export function segmentsOf(
  bounds: readonly number[],
  frames: readonly number[],
): readonly number[] {
  const sorted = [...new Set(bounds)].sort((one, other) => one - other);
  return frames.map(
    (frame) => sorted.filter((bound) => bound <= frame + 1e-6).length,
  );
}
