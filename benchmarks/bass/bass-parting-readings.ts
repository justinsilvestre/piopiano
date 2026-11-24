/** For one piece, where the engine prefers the experts' chord over another bass: the figures for the summary and the places to look at. */

import type { ComparedSpan } from "../analysts/analyst-comparison.ts";
import type { MeasureSpan, PlacedLabel } from "../references/place-labels.ts";
import type { BassPartingFigures } from "./bass-parting-figures.ts";
import {
  bassPlaceCountsOf,
  type PlacedBassPartingPlace,
  placedBassPartingPlacesOf,
} from "./bass-parting-places.ts";
import { bassPartingsOf } from "./bass-partings.ts";
import {
  sharedBassStretchesOfLabels,
  sharedBassStretchesOfSpans,
} from "./bass-stretches.ts";

type Snapshots = Parameters<typeof bassPartingsOf>[1];

/**
 * The stretches are those where two experts agree on chord and bass, given their compared spans,
 * or, with one expert, each of that expert's labels, given the passage's event onsets, beat lengths, and measures.
 */
export function bassPartingReadingsOf(
  spans: readonly ComparedSpan[] | undefined,
  labels: readonly PlacedLabel[],
  snapshots: Snapshots,
  {
    onsets,
    beats,
    spans: measures,
  }: Readonly<{
    onsets: readonly number[];
    beats: readonly number[];
    spans: ReadonlyMap<number, MeasureSpan>;
  }>,
): Readonly<{
  bassPartings: BassPartingFigures;
  bassPartingPlaces: readonly PlacedBassPartingPlace[];
}> {
  const stretches =
    spans === undefined
      ? sharedBassStretchesOfLabels(labels)
      : sharedBassStretchesOfSpans(spans);
  const { figures, partings } = bassPartingsOf(stretches, snapshots, onsets);
  const places = placedBassPartingPlacesOf(partings, {
    spans: measures,
    beats,
  });
  return {
    bassPartings: { ...figures, places: bassPlaceCountsOf(places) },
    bassPartingPlaces: places,
  };
}
