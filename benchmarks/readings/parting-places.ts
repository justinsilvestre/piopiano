/** Where the experts agree, the places where the engine does not prefer their reading in hindsight, each an unbroken stretch of the piece in one parting. */
import type { Parted, PlaceCounts } from "./agreed-partings.ts";
import type { Divergence } from "./agreed-readings.ts";

/** A place on one layer, with the stretches of the experts' readings it covers, in order. */
export type PartingPlace = Readonly<{
  layer: Divergence["layer"];
  parting: Parted;
  onset: number;
  end: number;
  parts: readonly Divergence[];
}>;

const TOLERANCE = 1e-9;

/** Groups the stretches into places: per layer, in time order, those in the same parting with no gap between them. */
export function partingPlacesOf(
  divergences: readonly Divergence[],
): readonly PartingPlace[] {
  return (["Chord", "Key"] as const).flatMap((layer) =>
    joined(
      divergences
        .filter((each) => each.layer === layer)
        .sort((one, other) => one.onset - other.onset),
    ),
  );
}

function joined(divergences: readonly Divergence[]): readonly PartingPlace[] {
  const places: PartingPlace[] = [];
  for (const each of divergences) {
    const last = places.at(-1);
    const isContinued =
      last !== undefined &&
      last.parting === each.parting &&
      Math.abs(last.end - each.onset) < TOLERANCE;
    if (isContinued)
      places[places.length - 1] = {
        ...last,
        end: each.end,
        parts: [...last.parts, each],
      };
    else places.push(placeOf(each));
  }
  return places;
}

const placeOf = (divergence: Divergence): PartingPlace => ({
  layer: divergence.layer,
  parting: divergence.parting,
  onset: divergence.onset,
  end: divergence.end,
  parts: [divergence],
});

export function placeCountsOf(
  places: readonly PartingPlace[],
  layer: Divergence["layer"],
): PlaceCounts {
  const count = (parting: Parted) =>
    places.filter((each) => each.layer === layer && each.parting === parting)
      .length;
  return {
    Dropped: count("Dropped"),
    NeverOffered: count("NeverOffered"),
    NotPreferred: count("NotPreferred"),
  };
}
