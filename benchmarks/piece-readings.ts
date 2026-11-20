/**
 * For one piece, what the engine does with the readings the experts share, and with the single ideas they label:
 * the figures for the summary, and the places a person will look at first.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { PARTED } from "./agreed-partings.ts";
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
import type { PartingPlace } from "./parting-places.ts";
import type { PlacedLabel } from "./place-labels.ts";
import type { Passage } from "./reference-passage.ts";
import { placeOf } from "./time-place.ts";

/** A place where the engine prefers another reading than the experts', with where it and each of its stretches start in the score. */
export type PlacedPartingPlace = PartingPlace &
  Readonly<{
    where: string;
    parts: readonly (Divergence & Readonly<{ where: string }>)[];
  }>;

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
  partingPlaces: readonly PlacedPartingPlace[];
  ideas: readonly IdeaResult[];
}>;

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
  const { figures, places: partingPlaces } = agreedReadingsOf(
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
    partingPlaces: inListingOrder(partingPlaces).map((each) => ({
      ...each,
      where: whereIn(passage, each.onset, each.parts[0]?.event ?? 0),
      parts: each.parts.map((part) => ({
        ...part,
        where: whereIn(passage, part.onset, part.event),
      })),
    })),
    ideas: ideaResultsOf(
      ideaMomentsOf(experts),
      snapshots,
      onsets,
      passage.spans,
    ),
  };
}

/** Where a time is in the score, by measure and beat, with the beat of the event at it. */
const whereIn = (passage: Passage, onset: number, event: number) =>
  placeOf(onset, passage.spans, passage.steps[event]?.beatLength ?? 0.25);

/** Where the passage's last measure ends, in whole notes. */
export const endOf = (passage: Passage) =>
  Math.max(
    0,
    ...[...passage.spans.values()].map((span) => span.start + span.length),
  );

/** Every place in the order to list them: chords, then keys, and within each the most serious parting first, then the longest. */
export function inListingOrder(
  places: readonly PartingPlace[],
): readonly PartingPlace[] {
  const ranked = [...places].sort(
    (one, other) =>
      PARTED.indexOf(one.parting) - PARTED.indexOf(other.parting) ||
      other.end - other.onset - (one.end - one.onset),
  );
  return (["Chord", "Key"] as const).flatMap((layer) =>
    ranked.filter((each) => each.layer === layer),
  );
}
