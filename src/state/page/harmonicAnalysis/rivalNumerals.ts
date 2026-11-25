/** Numerals of rival chords that have bars of their own, which the page shows though the way of hearing followed takes neither the chord nor its numerals. */
import {
  type Analysis,
  groundIdsAt,
  hypothesisOf,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefIn,
  compareByLikelihood,
} from "#state/harmonicAnalysis/belief.ts";
import { type Rank, rankFinder } from "#state/harmonicAnalysis/beliefRank.ts";
import type { Shown } from "#state/page/harmonicAnalysis/barsShown.ts";
import { numeralsOf } from "#state/page/harmonicAnalysis/numeralsBeside.ts";

/**
 * The numerals to show for the chords given, which have bars of their own: for each chord the way of hearing followed does not take,
 * that is not offered behind another and that has no numeral among those shown, its likeliest numeral the notes leave standing
 * in a key the way of hearing takes over the chord, where that numeral is the most likely or close to it,
 * so that a rival chord nearly as likely as the chord heard can be read in the key heard there. Numerals less likely are left out,
 * since their chords come and go beside the chord heard from one note to the next.
 */
export function numeralsOfRivalChords(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string>,
  shown: readonly Shown[],
): readonly Shown[] {
  const shownIds = new Set(shown.map((each) => each.belief.hypothesis.id));
  const hasNumeralShown = (chord: string) =>
    numeralsOf(analysis, eventIndex, chord).some((numeral) =>
      shownIds.has(numeral.hypothesis.id),
    );
  const isRival = ({ belief: { hypothesis } }: Shown) =>
    hypothesis.layer === "Harmony" &&
    hypothesis.noteIds !== undefined &&
    hypothesis.offeredBehind === undefined &&
    !memberIds.has(hypothesis.id) &&
    !hasNumeralShown(hypothesis.id);
  const numeralIn = numeralInKeyTakenFinder(analysis, eventIndex, memberIds);
  return shown.filter(isRival).flatMap(({ belief }) => {
    const numeral = numeralIn(belief);
    return numeral === undefined
      ? []
      : [{ belief: numeral, isDerived: false, isOfRival: true }];
  });
}

/** Finds a chord's likeliest numeral the notes leave standing, if it is the most likely or close to it, in a key the way of hearing takes over some of the chord's stretch. */
function numeralInKeyTakenFinder(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string>,
): (chord: Belief) => Belief | undefined {
  const isTakenOver = (key: string, chord: Belief) => {
    const span = beliefIn(analysis, key, eventIndex)?.span;
    return (
      memberIds.has(key) &&
      span !== undefined &&
      span.start < (chord.span.end ?? Number.POSITIVE_INFINITY) &&
      chord.span.start < (span.end ?? Number.POSITIVE_INFINITY)
    );
  };
  const rankOf = rankFinder(analysis, eventIndex);
  const keysOf = (numeral: Belief) =>
    groundIdsAt(analysis, eventIndex, numeral.hypothesis.id).filter(
      (id) => hypothesisOf(analysis, id)?.layer === "Key",
    );
  return (chord) =>
    numeralsOf(analysis, eventIndex, chord.hypothesis.id)
      .filter(
        (numeral) =>
          numeral.standing === "Live" &&
          RANKS_SHOWN.includes(rankOf(numeral)) &&
          keysOf(numeral).some((key) => isTakenOver(key, chord)),
      )
      .sort(compareByLikelihood)[0];
}

const RANKS_SHOWN: readonly Rank[] = ["MostLikely", "Close"];
