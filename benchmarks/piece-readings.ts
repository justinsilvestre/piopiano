/**
 * For one piece, what the engine does with the readings the experts share, and with the single ideas they label:
 * the figures for the summary, and the places a person will look at first.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type AgreedFigures,
  agreedReadingsOf,
  agreedStretchesOfLabels,
  agreedStretchesOfSpans,
  type Divergence,
} from "./agreed-readings.ts";
import type { ComparedSpan } from "./analyst-comparison.ts";
import { followedOffering } from "./followed-offering.ts";
import {
  type IdeaResult,
  ideaMomentsOf,
  ideaResultsOf,
} from "./idea-moments.ts";
import { type MusicBlanks, musicBlanksOf } from "./moment-readings.ts";
import {
  type MomentFigures,
  momentFiguresOf,
  placesOfLabels,
  placesOfSpans,
} from "./moments-by-agreement.ts";
import { type LayerTimings, offerTimingsOf } from "./offer-timing.ts";
import type { PlacedLabel } from "./place-labels.ts";
import type { Passage } from "./reference-passage.ts";
import { placeOf } from "./time-place.ts";

/** A stretch where the engine prefers another reading than the experts', with its place in the score. */
export type PlacedDivergence = Divergence & Readonly<{ place: string }>;

/**
 * `agreed` counts the hypotheses as the engine holds them, and `followed` the same with unlikely chords still followed counted as offered
 * and spans never brought up to date left out (see `followed-offering.ts`).
 */
export type PieceReadings = Readonly<{
  agreed: AgreedFigures;
  followed: AgreedFigures;
  timings: LayerTimings;
  moments: MomentFigures;
  blanks: MusicBlanks;
  divergences: readonly PlacedDivergence[];
  ideas: readonly IdeaResult[];
}>;

/** The most stretches of each layer a piece's report lists. */
const LISTED = { Chord: 10, Key: 5 } as const;

/** Readings the user is never shown come first: never opened, then set aside, then kept behind another. */
const ORDER = { NeverOpened: 0, SetAside: 1, RankedBehind: 2, Preferred: 3 };

export function pieceReadingsOf(
  experts: readonly Readonly<{
    name: string;
    labels: readonly PlacedLabel[];
  }>[],
  spans: readonly ComparedSpan[] | undefined,
  {
    snapshots,
    passage,
  }: Readonly<{
    snapshots: readonly Pick<
      Snapshot,
      "heard" | "hypotheses" | "likelihoods" | "rankings"
    >[];
    passage: Passage;
  }>,
): PieceReadings {
  const onsets = passage.steps.map((step) => step.timestamp);
  const stretches =
    spans === undefined
      ? agreedStretchesOfLabels(experts[0]?.labels ?? [])
      : agreedStretchesOfSpans(spans);
  const { figures, divergences } = agreedReadingsOf(
    stretches,
    snapshots,
    onsets,
  );
  const places =
    spans === undefined
      ? placesOfLabels(experts[0]?.labels ?? [])
      : placesOfSpans(spans);
  return {
    agreed: figures,
    followed: agreedReadingsOf(
      stretches,
      snapshots,
      onsets,
      followedOffering(snapshots),
    ).figures,
    timings: offerTimingsOf(stretches, snapshots, {
      onsets,
      beats: passage.steps.map((step) => step.beatLength),
    }),
    moments: momentFiguresOf(places, snapshots, onsets),
    blanks: musicBlanksOf(snapshots, onsets, endOf(passage)),
    divergences: listed(divergences).map((each) => ({
      ...each,
      place: placeOf(
        each.onset,
        passage.spans,
        passage.steps[each.event]?.beatLength ?? 0.25,
      ),
    })),
    ideas: ideaResultsOf(ideaMomentsOf(experts), snapshots, onsets),
  };
}

/** Where the passage's last measure ends, in whole notes. */
const endOf = (passage: Passage) =>
  Math.max(
    0,
    ...[...passage.spans.values()].map((span) => span.start + span.length),
  );

/** The stretches to list: per layer, the readings never shown first, then the longest. */
function listed(divergences: readonly Divergence[]): readonly Divergence[] {
  const ranked = [...divergences].sort(
    (one, other) =>
      ORDER[one.standing] - ORDER[other.standing] ||
      other.end - other.onset - (one.end - one.onset),
  );
  return (["Chord", "Key"] as const).flatMap((layer) =>
    ranked.filter((each) => each.layer === layer).slice(0, LISTED[layer]),
  );
}
