/** The places where the engine prefers the experts' chord over another bass, each an unbroken stretch of the piece with one bass against the experts'. */

import type { MeasureSpan } from "../references/place-labels.ts";
import { placeOf } from "../references/time-place.ts";
import type { BassParting } from "./bass-partings.ts";
import { BASS_STANDINGS, type BassStanding } from "./bass-standing.ts";

/** A place, with the partings it covers, in order. */
export type BassPartingPlace = Readonly<{
  standing: BassStanding;
  onset: number;
  end: number;
  parts: readonly BassParting[];
}>;

/** A place with where it starts in the score. */
export type PlacedBassPartingPlace = BassPartingPlace &
  Readonly<{ where: string }>;

const TOLERANCE = 1e-9;

/** The places of the partings in the order to list them, each placed in the score, given the length of the beat at each event. */
export function placedBassPartingPlacesOf(
  partings: readonly BassParting[],
  {
    spans,
    beats,
  }: Readonly<{
    spans: ReadonlyMap<number, MeasureSpan>;
    beats: readonly number[];
  }>,
): readonly PlacedBassPartingPlace[] {
  return inBassListingOrder(bassPartingPlacesOf(partings)).map((each) => ({
    ...each,
    where: placeOf(each.onset, spans, beats[each.parts[0]?.event ?? 0] ?? 0.25),
  }));
}

/** Groups the partings, in time order, into places: those that carry straight on with the same standing, the same expert bass, and the same member and note in the engine's bass. */
export function bassPartingPlacesOf(
  partings: readonly BassParting[],
): readonly BassPartingPlace[] {
  const places: BassPartingPlace[] = [];
  for (const each of [...partings].sort(
    (one, other) => one.onset - other.onset,
  )) {
    const last = places.at(-1);
    if (last !== undefined && isContinuedBy(last, each))
      places[places.length - 1] = {
        ...last,
        end: each.end,
        parts: [...last.parts, each],
      };
    else
      places.push({
        standing: each.standing,
        onset: each.onset,
        end: each.end,
        parts: [each],
      });
  }
  return places;
}

function isContinuedBy(place: BassPartingPlace, next: BassParting): boolean {
  const last = place.parts.at(-1);
  return (
    last !== undefined &&
    Math.abs(place.end - next.onset) < TOLERANCE &&
    last.standing === next.standing &&
    last.expertBass === next.expertBass &&
    last.engineMember === next.engineMember &&
    last.engineBass === next.engineBass
  );
}

/** The places in the order to list them: the standings from never opened to taken, and the longest first within each. */
export function inBassListingOrder<Place extends BassPartingPlace>(
  places: readonly Place[],
): readonly Place[] {
  return [...places].sort(
    (one, other) =>
      BASS_STANDINGS.indexOf(one.standing) -
        BASS_STANDINGS.indexOf(other.standing) ||
      other.end - other.onset - (one.end - one.onset),
  );
}

/** How many places are in each standing. */
export function bassPlaceCountsOf(
  places: readonly BassPartingPlace[],
): Readonly<Record<BassStanding, number>> {
  return Object.fromEntries(
    BASS_STANDINGS.map((standing) => [
      standing,
      places.filter((each) => each.standing === standing).length,
    ]),
  ) as Record<BassStanding, number>;
}
