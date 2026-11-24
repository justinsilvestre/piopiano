/**
 * Readings of the groups and phrases rows of one kind that end at the same place are one group or phrase that may begin in several places:
 * a cadence fixes where a group ends, while where it begins is only where a phrase may begin after the group before (Temperley, Cognition, p. 61).
 * Each such set is drawn as one bar, from the beginning the way of hearing followed takes, or else the likeliest, with a mark at each other beginning.
 * A tonicization heard from an applied chord that may begin in several places is drawn the same way, as one tab,
 * and so is a reading of the numerals row over several chords, such as a held harmony or a cadential six-four.
 */
import {
  type Analysis,
  groundIdsAt,
  hypothesisOf,
  type Layer,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefsAt,
  compareByLikelihood,
} from "#state/harmonicAnalysis/belief.ts";
import { rankFinder } from "#state/harmonicAnalysis/beliefRank.ts";
import { label } from "#state/harmonicAnalysis/position.ts";
import { likelihoodWord } from "#state/harmonicAnalysis/wording.ts";
import { type Shown, shownAt } from "#state/page/harmonicAnalysis/barsShown.ts";
import {
  endOf,
  withClosedEnds,
} from "#state/page/harmonicAnalysis/closedGroups.ts";
import {
  isHeldHarmony,
  laneOf,
} from "#state/page/harmonicAnalysis/heldHarmony.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysis/interpretations.ts";
import { markRankOf } from "#state/page/harmonicAnalysis/marks.ts";
import {
  tonicizationLabelForms,
  tonicizationOf,
} from "#state/page/harmonicAnalysis/tonicizations.ts";

/** Another beginning of a group or phrase, as its closer look lists it: where, and how likely. */
export type Beginning = Readonly<{
  belief: Belief;
  place: string;
  word: string;
}>;

/**
 * The bars shown, with the groups and phrases of one kind that end at the same place drawn as one bar, which holds the others as its beginnings.
 * The bar is that of the beginning the way of hearing followed with nothing chosen takes, or else the likeliest, so that choosing another beginning
 * leaves it in place: the chosen reading keeps a bar of its own, drawn beneath it.
 */
export function withBeginningsMerged(
  analysis: Analysis,
  eventIndex: number,
  shown: readonly Shown[],
  chosenId: string | undefined,
): readonly Shown[] {
  const isSame = sameReadingFinder(analysis, eventIndex);
  const isFollowed = followedFinder(analysis, eventIndex);
  const isAhead = (one: Shown, other: Shown) =>
    Number(isFollowed(other.belief)) - Number(isFollowed(one.belief)) ||
    compareByLikelihood(one.belief, other.belief) ||
    one.belief.span.start - other.belief.span.start;
  const setOf = (bar: Shown) =>
    shown.filter((other) => other === bar || isSame(other.belief, bar.belief));
  return shown.flatMap((bar) => {
    const set = setOf(bar);
    if (set.length === 1) return [bar];
    const [leader] = [...set].sort(isAhead);
    if (leader === undefined) return [bar];
    const isChosen = bar.belief.hypothesis.id === chosenId;
    if (bar !== leader)
      return isChosen ? [{ ...bar, beneath: leader.belief.hypothesis.id }] : [];
    const beginnings = set
      .filter(
        (other) => other !== bar && other.belief.hypothesis.id !== chosenId,
      )
      .map((other) => other.belief)
      .sort((one, other) => one.span.start - other.span.start);
    return [{ ...bar, beginnings }];
  });
}

/**
 * The bars shown, with the groups of phrases of the way of hearing followed marked for the first line of their row.
 * Where one begins on the chord that closes the group before it, both stay on that line and share the chord's stretch:
 * the one before is drawn up to its cadence's end (see `withClosedEnds`), and this one from there.
 * The group before is found among all those heard, whether or not its bar is in view, so that a bar keeps its place as the score is scrolled.
 */
export function withFollowedGroupsOnOneLine(
  analysis: Analysis,
  eventIndex: number,
  shown: readonly Shown[],
): readonly Shown[] {
  const isFollowed = followedFinder(analysis, eventIndex);
  const isFollowedGroup = (belief: Belief) =>
    belief.hypothesis.layer === "Group" && isFollowed(belief);
  const closedEnds = withClosedEnds(
    analysis,
    eventIndex,
    beliefsAt(analysis, eventIndex)
      .filter(isFollowedGroup)
      .map((belief) => ({ belief, isDerived: false })),
  ).filter((each) => each.isClosed);
  const startOf = ({ belief }: Shown) => {
    const { start, end } = belief.span;
    const before = closedEnds
      .filter((each) => each.belief.span.start < start - TOLERANCE)
      .sort((one, other) => other.belief.span.start - one.belief.span.start)[0];
    const beforeEnd = before?.belief.span.end;
    return beforeEnd !== undefined &&
      start < beforeEnd &&
      (end === undefined || end > beforeEnd)
      ? beforeEnd
      : start;
  };
  return shown.map((bar) => {
    if (!isFollowedGroup(bar.belief)) return bar;
    const { belief } = bar;
    return {
      ...bar,
      line: 1,
      belief: { ...belief, span: { ...belief.span, start: startOf(bar) } },
    };
  });
}

/** The other beginnings of a group or phrase that have bars or marks after the event, from the earliest, each with where it is and how likely. */
export function otherBeginningsOf(
  analysis: Analysis,
  eventIndex: number,
  belief: Belief,
): readonly Beginning[] {
  const isSame = sameReadingFinder(analysis, eventIndex);
  const rankOf = rankFinder(analysis, eventIndex);
  return shownAt(analysis, eventIndex)
    .filter((other) => isSame(other, belief) && rankOf(other) !== "FarBehind")
    .sort((one, other) => one.span.start - other.span.start)
    .map((other) => ({
      belief: other,
      place: label(analysis, other.span.start),
      word: likelihoodWord(other.standing, markRankOf(rankOf(other))),
    }));
}

/**
 * Finds whether two readings are the same group or phrase from different beginnings: of the same row and kind, ending at the same place
 * (see `endOf`), and beginning at different places. Two tonicizations of the same chord of the same key, ending together,
 * are the same moment heard from an applied chord that begins in different places, so they count as one too,
 * as do two readings of the numerals row of the same name over several chords, ending together.
 */
export function sameReadingFinder(
  analysis: Analysis,
  eventIndex: number,
): (one: Belief, other: Belief) => boolean {
  const ends = new Map<Belief, number | undefined>();
  const endKnown = (belief: Belief) => {
    if (!ends.has(belief))
      ends.set(belief, endOf(analysis, eventIndex, belief));
    return ends.get(belief);
  };
  const kindOf = kindFinder(analysis, eventIndex);
  return (one, other) => {
    if (one === other) return false;
    const kind = kindOf(one);
    if (kind === undefined) return false;
    const oneEnd = endKnown(one);
    const otherEnd = endKnown(other);
    return (
      one.hypothesis.layer === other.hypothesis.layer &&
      kind === kindOf(other) &&
      Math.abs(one.span.start - other.span.start) > TOLERANCE &&
      (oneEnd === undefined
        ? otherEnd === undefined
        : otherEnd !== undefined && Math.abs(oneEnd - otherEnd) < TOLERANCE)
    );
  };
}

/** The rows whose readings may begin in several places. */
const LAYERS_OF_BEGINNINGS: readonly Layer[] = ["Group", "Phrase"];

/**
 * Finds the kind of a reading that may begin in several places, or nothing for any other reading: a tonicization's kind names the chord it tonicizes,
 * and that of a reading of the numerals row over several chords is its name. A Roman numeral names one chord, so it is not such a reading.
 */
function kindFinder(
  analysis: Analysis,
  eventIndex: number,
): (belief: Belief) => string | undefined {
  const isOverNumerals = (id: string) =>
    groundIdsAt(analysis, eventIndex, id).every(
      (ground) => hypothesisOf(analysis, ground)?.layer !== "Harmony",
    );
  return ({ hypothesis }) => {
    if (LAYERS_OF_BEGINNINGS.includes(hypothesis.layer))
      return hypothesis.pattern?.id ?? hypothesis.label;
    if (
      isHeldHarmony(hypothesis) ||
      (laneOf(hypothesis) === "Function" && isOverNumerals(hypothesis.id))
    )
      return hypothesis.label;
    const [kind] = tonicizationLabelForms(tonicizationOf(analysis, hypothesis));
    return kind;
  };
}

/** Finds whether the way of hearing followed with nothing chosen takes a reading. */
export function followedFinder(
  analysis: Analysis,
  eventIndex: number,
): (belief: Belief) => boolean {
  const memberIds = interpretationFollowed(
    analysis,
    eventIndex,
    undefined,
  )?.memberIds;
  return (belief) => memberIds?.has(belief.hypothesis.id) ?? false;
}

const TOLERANCE = 1e-9;
