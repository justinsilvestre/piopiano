/**
 * For one piece, what the engine does with the readings the experts share, and with the single ideas they label:
 * the figures for the summary, and the places a person will look at first.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import type { ComparedSpan } from "../analysts/analyst-comparison.ts";
import type { BassPartingFigures } from "../bass/bass-parting-figures.ts";
import type { PlacedBassPartingPlace } from "../bass/bass-parting-places.ts";
import { bassPartingReadingsOf } from "../bass/bass-parting-readings.ts";
import {
  type IdeaResult,
  ideaMomentsOf,
  ideaResultsOf,
} from "../ideas/idea-moments.ts";
import type { PlacedLabel } from "../references/place-labels.ts";
import type { Passage } from "../references/reference-passage.ts";
import { placeOf } from "../references/time-place.ts";
import { PARTED } from "./agreed-partings.ts";
import {
  type AgreedFigures,
  agreedReadingsOf,
  agreedStretchesOfLabels,
  agreedStretchesOfSpans,
} from "./agreed-readings.ts";
import {
  type CopyYield,
  copyYieldOf,
  yieldPlacesOfLabels,
  yieldPlacesOfSpans,
} from "./copy-yield.ts";
import { followedOffering } from "./followed-offering.ts";
import { type MusicBlanks, musicBlanksOf } from "./moment-readings.ts";
import {
  type MomentFigures,
  momentFiguresOf,
  placesOfLabels,
  placesOfSpans,
} from "./moments-by-agreement.ts";
import { neverOfferedSplitOf } from "./never-offered-readings.ts";
import type { NeverOfferedSplit } from "./never-offered-split.ts";
import { type LayerTimings, offerTimingsOf } from "./offer-timing.ts";
import type { PartingPlace } from "./parting-places.ts";

/** A place where the engine prefers another reading than the experts', with where it starts in the score. */
export type PlacedPartingPlace = PartingPlace & Readonly<{ where: string }>;

/**
 * `agreed` counts the hypotheses as the engine holds them, and `followed` the same with unlikely chords still followed counted as offered
 * and spans never brought up to date left out (see `followed-offering.ts`).
 * `neverOffered` is a diagnostic that divides the chord time never offered by whether the experts' chord is offered nearby; it is not credit, and no other figure depends on it.
 */
export type PieceReadings = Readonly<{
  agreed: AgreedFigures;
  followed: AgreedFigures;
  timings: LayerTimings;
  moments: MomentFigures;
  copies: CopyYield;
  blanks: MusicBlanks;
  partingPlaces: readonly PlacedPartingPlace[];
  neverOffered: NeverOfferedSplit;
  bassPartings: BassPartingFigures;
  bassPartingPlaces: readonly PlacedBassPartingPlace[];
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
    copies: copyYieldOf(
      spans === undefined
        ? yieldPlacesOfLabels(experts[0]?.labels ?? [])
        : yieldPlacesOfSpans(spans),
      snapshots.at(-1),
      onsets,
    ),
    blanks: musicBlanksOf(snapshots, onsets, endOf(passage)),
    neverOffered: neverOfferedSplitOf(
      stretches,
      snapshots,
      { onsets, beats: passage.steps.map((step) => step.beatLength) },
      partingPlaces,
    ),
    partingPlaces: inListingOrder(partingPlaces).map((each) => ({
      ...each,
      where: placeOf(
        each.onset,
        passage.spans,
        passage.steps[each.parts[0]?.event ?? 0]?.beatLength ?? 0.25,
      ),
    })),
    ...bassPartingReadingsOf(spans, experts[0]?.labels ?? [], snapshots, {
      onsets,
      beats: passage.steps.map((step) => step.beatLength),
      spans: passage.spans,
    }),
    ideas: ideaResultsOf(
      ideaMomentsOf(experts),
      snapshots,
      onsets,
      passage.spans,
    ),
  };
}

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
