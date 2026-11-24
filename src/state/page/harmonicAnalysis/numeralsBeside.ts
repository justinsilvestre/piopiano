/** Numerals of chords offered behind, which the page shows beside the numerals the interpretation followed takes, though it leaves them out. */
import {
  type Analysis,
  groundIdsAt,
  hypothesisOf,
  type Layer,
} from "#state/harmonicAnalysis/analysis.ts";
import { type Belief, beliefIn } from "#state/harmonicAnalysis/belief.ts";

/**
 * Whether a numeral names a chord offered behind another chord, one that rests on that other chord and sounds with it,
 * where the interpretation takes a numeral of the other chord in the same key. A chord that only follows the one it rests on is not offered behind it.
 * Such a numeral is a second way of hearing the same notes in the key heard there.
 */
export function behindNumeralTakenFilter(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string>,
): (belief: Belief) => boolean {
  const groundsOf = (id: string) => groundIdsAt(analysis, eventIndex, id);
  const inLayer = (ids: readonly string[], layer: Layer) =>
    ids.filter((id) => hypothesisOf(analysis, id)?.layer === layer);
  const takenKeysByChord = takenKeysByChordOf(analysis, memberIds, groundsOf);
  const spanOf = (id: string) => beliefIn(analysis, id, eventIndex)?.span;
  const isHeardTogether = (chord: string, leader: string) => {
    const first = spanOf(chord);
    const second = spanOf(leader);
    return (
      first !== undefined &&
      second !== undefined &&
      first.start < (second.end ?? Number.POSITIVE_INFINITY) &&
      second.start < (first.end ?? Number.POSITIVE_INFINITY)
    );
  };
  return ({ hypothesis }) => {
    const grounds = groundsOf(hypothesis.id);
    const keys = inLayer(grounds, "Key");
    return inLayer(grounds, "Harmony").some((chord) =>
      inLayer(groundsOf(chord), "Harmony").some(
        (leader) =>
          isHeardTogether(chord, leader) &&
          keys.some((key) => takenKeysByChord(leader).has(key)),
      ),
    );
  };
}

/** Finds the keys of the numerals the interpretation takes of a chord, worked out once for each chord asked about. */
function takenKeysByChordOf(
  analysis: Analysis,
  memberIds: ReadonlySet<string>,
  groundsOf: (id: string) => readonly string[],
): (chord: string) => ReadonlySet<string> {
  let byChord: Map<string, Set<string>> | undefined;
  return (chord) => {
    byChord ??= keysByChord(analysis, memberIds, groundsOf);
    return byChord.get(chord) ?? new Set();
  };
}

function keysByChord(
  analysis: Analysis,
  memberIds: ReadonlySet<string>,
  groundsOf: (id: string) => readonly string[],
): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>();
  for (const id of memberIds) {
    if (hypothesisOf(analysis, id)?.layer !== "Function") continue;
    const grounds = groundsOf(id);
    const keys = grounds.filter(
      (ground) => hypothesisOf(analysis, ground)?.layer === "Key",
    );
    for (const chord of grounds)
      if (hypothesisOf(analysis, chord)?.layer === "Harmony")
        found.set(chord, new Set([...(found.get(chord) ?? []), ...keys]));
  }
  return found;
}
