/**
 * Every place where the engine's standing with the experts' key, chord or cadence changed between two runs, piece by piece,
 * with the music each place covers: a stretch's own time, and for a cadence a window around its arrival.
 */

import { cadenceChangesOf } from "../cadences/cadence-changes.ts";
import type { Parting } from "../readings/agreed-partings.ts";
import { isShared, type SummaryPiece } from "../runs/summary-piece.ts";
import type { MeasuredLayer } from "./layer-grounds.ts";
import type { Change } from "./reading-change.ts";
import { stretchChangesOf } from "./stretch-changes.ts";

/**
 * A changed place. `isShared` says whether two experts share the reading. `length` is in whole notes, for keys and chords;
 * `window` is the music the place covers, where the summary gives its time. `heard` says what each run heard or named there.
 * `named` is how a list of permitted losses names the reading: a cadence by its kind, a key or chord by the experts' first reading there.
 */
export type PlaceChange = Readonly<{
  piece: string;
  kind: string;
  isShared: boolean;
  layer: MeasuredLayer;
  change: Change;
  partings: readonly [Parting, Parting];
  where: string;
  length: number | undefined;
  window: readonly [number, number] | undefined;
  reading: string;
  named: string;
  heard: readonly [string, string];
  unmet: readonly string[];
}>;

export function placeChangesOf(
  before: readonly SummaryPiece[],
  after: readonly SummaryPiece[],
): readonly PlaceChange[] {
  return before.flatMap((was) => {
    const is = after.find((each) => each.name === was.name);
    return is === undefined
      ? []
      : [...stretchesOf(was, is), ...cadencesOf(was, is)];
  });
}

function stretchesOf(was: SummaryPiece, is: SummaryPiece): PlaceChange[] {
  return (["Chord", "Key"] as const).flatMap((layer) =>
    stretchChangesOf(
      was.partingPlaces,
      is.partingPlaces,
      layer,
      is.measures,
    ).map((each) => ({
      piece: is.name,
      kind: is.kind,
      isShared: isShared(is),
      layer,
      change: each.change,
      partings: each.partings,
      where: each.where,
      length: each.end - each.onset,
      window: [each.onset, each.end] as const,
      reading: each.readings.join("; "),
      named: each.readings[0] ?? "",
      heard: [each.heardBefore.join("; "), each.heardAfter.join("; ")] as const,
      unmet: [],
    })),
  );
}

/**
 * The cadences that changed. Their window runs from one measure before the arrival to one beat after it:
 * a choice, wide enough to hold the chords that lead to the goal and the goal chord's first beat.
 */
function cadencesOf(was: SummaryPiece, is: SummaryPiece): PlaceChange[] {
  return cadenceChangesOf(was.cadences.references, is.cadences.references).map(
    ({ cadence, ...each }) => {
      const { onset, measureLength, beat } = cadence;
      return {
        piece: is.name,
        kind: is.kind,
        isShared: isShared(is) && cadence.agreement === "Both",
        layer: "Cadence",
        change: each.change,
        partings: each.partings,
        where: cadence.where,
        length: undefined,
        window:
          onset === undefined ||
          measureLength === undefined ||
          beat === undefined
            ? undefined
            : ([onset - measureLength, onset + beat] as const),
        reading: `${cadence.kind} in ${cadence.key} (${each.experts.join(", ")})`,
        named: cadence.kind,
        heard: [
          standingWords(was, cadence),
          standingWords(is, cadence),
        ] as const,
        unmet: each.unmet,
      };
    },
  );
}

/** What a run named at the expert's cadence, at the time and in hindsight. */
function standingWords(
  piece: SummaryPiece,
  cadence: Readonly<{ expert: string; kind: string; where: string }>,
): string {
  const found = piece.cadences.references.find(
    (each) =>
      each.expert === cadence.expert &&
      each.kind === cadence.kind &&
      each.where === cadence.where,
  );
  return found === undefined
    ? "–"
    : `${STANDINGS[found.atTheTime]} at the time, ${STANDINGS[found.hindsight]} in hindsight`;
}

const STANDINGS = {
  Preferred: "preferred",
  Named: "named",
  OtherKind: "another kind only",
  SetAside: "set aside",
  NeverNamed: "never named",
} as const;
