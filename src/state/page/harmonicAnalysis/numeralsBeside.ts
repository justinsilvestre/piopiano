/** Numerals of chords offered behind, which the page shows beside the numerals the interpretation followed takes, though it leaves them out. */
import {
  type Analysis,
  dependentIdsAt,
  groundIdsAt,
  type Hypothesis,
  hypothesisOf,
  type Layer,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefIn,
  compareByLikelihood,
} from "#state/harmonicAnalysis/belief.ts";
import {
  augmentedSixthChord,
  borrowedChord,
} from "#state/harmonicAnalysis/patterns/chromaticChord.ts";
import { diatonicChord } from "#state/harmonicAnalysis/patterns/numeral.ts";

/**
 * Whether a numeral names a chord offered behind another chord, one that rests on that other chord and sounds with it,
 * where the interpretation takes a numeral of the other chord in the same key. A chord that only follows the one it rests on is not offered behind it.
 * Such a numeral is a second way of hearing the same notes in the key heard there.
 * A chord that would be borrowed from the parallel mode in that key, such as F major in G major, is not a second hearing of notes in that key:
 * where it is diatonic in another key the interpretation takes there, as C major around a tonicization of G, its numeral in that key is shown instead,
 * the likeliest where there are several.
 * A chord with no numeral at all in the key taken, as F minor beside I of a tonicized G major, shows its diatonic numeral in another key
 * the interpretation takes there in the same way, and so does a chord offered behind a chord the interpretation takes without any numeral of it,
 * as where the key changes, unless the interpretation takes a numeral of the chord itself. Such a chord with no diatonic numeral in a key taken there
 * shows its likeliest numeral of another kind in such a key, as a secondary leading-tone chord, other than a borrowed one.
 * Where such a numeral is shown, the chord's numerals of the same kind in the same key, as over its other inversions, are shown with it.
 * Failing that, an augmented sixth chord, which is named in the key whose sixth degree is its bass whatever key it is heard in,
 * shows its likeliest numeral as an augmented sixth chord.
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
  const takenKeysBehind = (chord: string) =>
    inLayer(groundsOf(chord), "Harmony")
      .filter((leader) => isHeardTogether(chord, leader))
      .flatMap((leader) => [...takenKeysByChord(leader)]);
  const isKeyTakenOver = (key: string, chord: string) => {
    const keySpan = spanOf(key);
    const chordSpan = spanOf(chord);
    return (
      memberIds.has(key) &&
      keySpan !== undefined &&
      chordSpan !== undefined &&
      keySpan.start < (chordSpan.end ?? Number.POSITIVE_INFINITY) &&
      chordSpan.start < (keySpan.end ?? Number.POSITIVE_INFINITY)
    );
  };
  const isInKeyTakenOver = (numeral: string, chord: string) =>
    inLayer(groundsOf(numeral), "Key").some((key) =>
      isKeyTakenOver(key, chord),
    );
  const diatonicInstead = likeliestFinder(
    analysis,
    eventIndex,
    isInKeyTakenOver,
    (pattern) => pattern === diatonicChord.id,
  );
  const unborrowedInstead = likeliestFinder(
    analysis,
    eventIndex,
    isInKeyTakenOver,
    (pattern) => pattern !== borrowedChord.id,
  );
  const isBehindChordTaken = (chord: string) =>
    inLayer(groundsOf(chord), "Harmony").some(
      (leader) => memberIds.has(leader) && isHeardTogether(chord, leader),
    );
  const keyOf = (numeral: string) => inLayer(groundsOf(numeral), "Key")[0];
  const isAsInstead = (chord: string, numeral: Hypothesis) => {
    const instead = numeralInstead(chord);
    if (instead === undefined) return false;
    return (
      instead === numeral.id ||
      (hypothesisOf(analysis, instead)?.pattern?.id === numeral.pattern?.id &&
        keyOf(instead) === keyOf(numeral.id) &&
        beliefIn(analysis, numeral.id, eventIndex)?.standing === "Live")
    );
  };
  const numeralInstead = (chord: string) => {
    const keys = takenKeysBehind(chord);
    const numerals = numeralsOf(analysis, eventIndex, chord).filter(
      (numeral) => numeral.standing === "Live",
    );
    if (
      (keys.length === 0 && !isBehindChordTaken(chord)) ||
      numerals.some((numeral) => memberIds.has(numeral.hypothesis.id)) ||
      numerals.some((numeral) =>
        inLayer(groundsOf(numeral.hypothesis.id), "Key").some((key) =>
          keys.includes(key),
        ),
      )
    )
      return undefined;
    return (
      diatonicInstead(chord) ??
      (keys.length === 0 ? unborrowedInstead(chord) : undefined) ??
      numerals
        .filter(
          (numeral) =>
            numeral.hypothesis.pattern?.id === augmentedSixthChord.id,
        )
        .sort(compareByLikelihood)[0]?.hypothesis.id
    );
  };
  return ({ hypothesis }) => {
    const grounds = groundsOf(hypothesis.id);
    const chords = inLayer(grounds, "Harmony");
    const isInTakenKey = (chord: string) =>
      inLayer(grounds, "Key").some((key) =>
        takenKeysBehind(chord).includes(key),
      );
    if (hypothesis.pattern?.id === borrowedChord.id)
      return chords.some(
        (chord) => isInTakenKey(chord) && diatonicInstead(chord) === undefined,
      );
    return chords.some(
      (chord) =>
        isInTakenKey(chord) ||
        isAsInstead(chord, hypothesis) ||
        (diatonicInstead(chord) === hypothesis.id &&
          numeralsOf(analysis, eventIndex, chord).some(
            (numeral) =>
              numeral.hypothesis.pattern?.id === borrowedChord.id &&
              groundsOf(numeral.hypothesis.id).some((key) =>
                takenKeysBehind(chord).includes(key),
              ),
          )),
    );
  };
}

/**
 * Whether a numeral names an augmented sixth chord the interpretation takes where it takes no numeral of that chord, as where the key followed
 * is one the chord has no numeral in. An augmented sixth chord is named in the key whose sixth degree is its bass, whatever key it is heard in,
 * so its likeliest numeral as an augmented sixth chord is shown.
 */
export function augmentedSixthUntakenFilter(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string>,
): (belief: Belief) => boolean {
  const likeliestOf = (chord: string) => {
    const numerals = numeralsOf(analysis, eventIndex, chord);
    if (numerals.some((numeral) => memberIds.has(numeral.hypothesis.id)))
      return undefined;
    return numerals
      .filter(
        (numeral) =>
          numeral.standing === "Live" &&
          numeral.hypothesis.pattern?.id === augmentedSixthChord.id,
      )
      .sort(compareByLikelihood)[0]?.hypothesis.id;
  };
  return ({ hypothesis }) =>
    hypothesis.pattern?.id === augmentedSixthChord.id &&
    groundIdsAt(analysis, eventIndex, hypothesis.id).some(
      (chord) =>
        hypothesisOf(analysis, chord)?.layer === "Harmony" &&
        memberIds.has(chord) &&
        likeliestOf(chord) === hypothesis.id,
    );
}

/** Finds the likeliest numeral of a kind the notes leave standing of a chord, by id, among those in a key the interpretation takes over it. */
function likeliestFinder(
  analysis: Analysis,
  eventIndex: number,
  isInKeyTaken: (numeral: string, chord: string) => boolean,
  isOfKind: (pattern: string | undefined) => boolean,
): (chord: string) => string | undefined {
  return (chord) =>
    numeralsOf(analysis, eventIndex, chord)
      .filter(
        (numeral) =>
          numeral.standing === "Live" &&
          isOfKind(numeral.hypothesis.pattern?.id) &&
          isInKeyTaken(numeral.hypothesis.id, chord),
      )
      .sort(compareByLikelihood)[0]?.hypothesis.id;
}

function numeralsOf(
  analysis: Analysis,
  eventIndex: number,
  chord: string,
): readonly Belief[] {
  return dependentIdsAt(analysis, eventIndex, chord).flatMap((id) => {
    const belief = beliefIn(analysis, id, eventIndex);
    return belief?.hypothesis.layer === "Function" ? [belief] : [];
  });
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
