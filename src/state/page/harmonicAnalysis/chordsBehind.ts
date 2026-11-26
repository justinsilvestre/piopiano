/**
 * How chords offered behind the preferred chord are drawn: each in the row beneath the chord it is offered behind, its leader,
 * or where it is offered behind several chords shown, beneath the likeliest of them.
 * One that is the leader's own chord heard from an earlier beat is drawn as a tail over only the stretch before the leader begins,
 * joined to it, and the two read as one chord that may begin in either place (see `tails.ts`).
 * Any other has a bar of its own over its whole stretch, even where it begins before its leader.
 * A reading of several chords over such a chord, such as a pair of chords, says nothing that the same reading over the leader and the chord's tail
 * do not, so where that reading is drawn, it is not. A reading of the numerals row over it, such as its Roman numeral, is drawn as a tail of the same reading
 * over the leader, as the chord is of its leader, where the chord's own tail is drawn. Of offered chords with the same name over overlapping stretches, one bar is drawn,
 * and the numeral of a chord left out is left out with it. Of the numerals with the same name over overlapping stretches, one over a chord drawn is drawn.
 */
import { compare } from "#core/compare.ts";
import {
  type Analysis,
  groundIdsAt,
  hypothesisOf,
  leaderIdsAt,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  compareByLikelihood,
} from "#state/harmonicAnalysis/belief.ts";
import type { Shown } from "#state/page/harmonicAnalysis/barsShown.ts";
import { overlaps } from "#state/page/harmonicAnalysis/chordGroups.ts";

/**
 * The bars shown, with each chord offered behind another placed beneath it, readings over such chords left out where the same reading over the leader is drawn,
 * and one bar for each offered chord heard more than once over the same music.
 */
export function withChordsBehind(
  analysis: Analysis,
  eventIndex: number,
  shown: readonly Shown[],
  until: number,
): readonly Shown[] {
  const byId = new Map(shown.map((each) => [each.belief.hypothesis.id, each]));
  const copiedOf = copyFinder(analysis, eventIndex, shown);
  const leaderOf = (bar: Shown) =>
    leaderIdsAt(analysis, eventIndex, bar.belief.hypothesis)
      .flatMap((id) => byId.get(id) ?? [])
      .sort((one, other) => compareLeaders(bar, one, other))[0];
  const placed = shown.flatMap((each) => {
    const leader = leaderOf(each);
    if (leader !== undefined) return [beneath(each, leader)];
    const copied = copiedOf(each);
    if (copied === undefined) return [each];
    return each.belief.hypothesis.layer === "Function"
      ? [beneath(each, copied)]
      : [];
  });
  const isOverOfferedChord = (bar: Shown) =>
    bar.belief.hypothesis.layer === "Function" &&
    groundIdsAt(analysis, eventIndex, idOf(bar)).some(
      (id) => hypothesisOf(analysis, id)?.offeredBehind !== undefined,
    );
  const isNumeralsRow = (bar: Shown) =>
    bar.belief.hypothesis.layer === "Function";
  const chordsKept = withoutRepeats(
    placed.filter((bar) => !isNumeralsRow(bar)),
    until,
    isOverOfferedChord,
  );
  const keptIds = new Set(chordsKept.map(idOf));
  const left = new Set(
    placed
      .filter((bar) => !isNumeralsRow(bar) && !chordsKept.includes(bar))
      .map(idOf),
  );
  const groundsOf = (bar: Shown) =>
    groundIdsAt(analysis, eventIndex, idOf(bar));
  const isOverChordLeft = (bar: Shown) =>
    groundsOf(bar).some((id) => left.has(id)) ||
    (bar.isTail === true && !groundsOf(bar).some((id) => keptIds.has(id)));
  const numeralsKept = withoutRepeats(
    placed.filter((bar) => isNumeralsRow(bar) && !isOverChordLeft(bar)),
    until,
    isOverOfferedChord,
  );
  return placed.filter(
    (bar) => chordsKept.includes(bar) || numeralsKept.includes(bar),
  );
}

function idOf(bar: Shown): string {
  return bar.belief.hypothesis.id;
}

/**
 * Finds the reading that a reading of several chords, or of the numerals lane, is a copy of, if it is one: it rests on a chord offered behind another from an earlier beat,
 * and the reading it copies, of the same lane and name, begins later, rests on that chord's leader and is shown.
 */
function copyFinder(
  analysis: Analysis,
  eventIndex: number,
  shown: readonly Shown[],
): (reading: Shown) => Shown | undefined {
  const chordsUnder = chordsUnderFinder(analysis, eventIndex);
  const isOverChords = ({ belief: { hypothesis } }: Shown) =>
    hypothesis.layer === "Function" ||
    (hypothesis.layer === "Harmony" && hypothesis.noteIds === undefined);
  return (reading) => {
    if (!isOverChords(reading)) return undefined;
    const { hypothesis, span } = reading.belief;
    const leaderIds = chordsUnder(hypothesis.id).flatMap((chord) => {
      const copy = hypothesisOf(analysis, chord);
      return copy === undefined ? [] : leaderIdsAt(analysis, eventIndex, copy);
    });
    if (leaderIds.length === 0) return undefined;
    return shown.find(
      (other) =>
        other !== reading &&
        other.belief.hypothesis.layer === hypothesis.layer &&
        other.belief.hypothesis.label === hypothesis.label &&
        other.belief.span.start > span.start + TOLERANCE &&
        chordsUnder(other.belief.hypothesis.id).some((id) =>
          leaderIds.includes(id),
        ),
    );
  };
}

/**
 * What orders the leaders of a chord offered behind several: the likeliest first, and of those as likely, the leader of the same chord, so that the chord is drawn as its tail,
 * then the one that begins first, then by name. A leader keeps where it begins and its name when the analysis revises it,
 * so that the chord stays beneath the same chord as its leaders are revised.
 */
function compareLeaders(bar: Shown, one: Shown, other: Shown): number {
  const keyOf = (leader: Shown) => [
    chordOf(leader.belief.hypothesis.label) ===
    chordOf(bar.belief.hypothesis.label)
      ? 0
      : 1,
    leader.belief.span.start,
    leader.belief.hypothesis.label,
  ];
  return (
    compareByLikelihood(one.belief, other.belief) ||
    compare(keyOf(one), keyOf(other))
  );
}

/**
 * The bar drawn beneath the one given, as a tail over only the stretch before that one begins where it is the same chord beginning earlier.
 * Another chord that begins earlier, such as one a lone line implies before its leader opens, keeps its whole stretch.
 */
function beneath(bar: Shown, above: Shown): Shown {
  const { span } = bar.belief;
  const start = above.belief.span.start;
  const isTail =
    span.start < start - TOLERANCE &&
    chordOf(bar.belief.hypothesis.label) ===
      chordOf(above.belief.hypothesis.label);
  return {
    ...bar,
    beneath: above.belief.hypothesis.id,
    ...(isTail
      ? {
          belief: { ...bar.belief, span: { start: span.start, end: start } },
          isTail,
        }
      : {}),
  };
}

/**
 * The bars with one for each chord offered behind another over the same music: of such chords, their numerals, and bars drawn beneath others, in the same lane,
 * those with the same name whose stretches overlap, and tails of chords on the same root over the same stretch, the one that stands best,
 * then the likeliest, then the shortest.
 */
function withoutRepeats(
  bars: readonly Shown[],
  until: number,
  isOverOfferedChord: (bar: Shown) => boolean,
): readonly Shown[] {
  const isOffered = (bar: Shown) =>
    bar.beneath !== undefined ||
    bar.belief.hypothesis.offeredBehind !== undefined ||
    isOverOfferedChord(bar);
  const offered = bars.filter(isOffered);
  const isAhead = (one: Shown, other: Shown) =>
    standingOrder(one.belief) - standingOrder(other.belief) ||
    compareByLikelihood(one.belief, other.belief) ||
    lengthOf(one.belief, until) - lengthOf(other.belief, until);
  const repeats = (one: Shown, other: Shown) =>
    one.belief.hypothesis.layer === other.belief.hypothesis.layer &&
    (isSameNameOverlapping(one, other, until) || isSameTail(one, other));
  return bars.filter(
    (bar, index) =>
      !isOffered(bar) ||
      !offered.some(
        (other) =>
          other !== bar &&
          repeats(bar, other) &&
          (isAhead(other, bar) < 0 ||
            (isAhead(other, bar) === 0 && bars.indexOf(other) < index)),
      ),
  );
}

function isSameNameOverlapping(
  one: Shown,
  other: Shown,
  until: number,
): boolean {
  return (
    one.belief.hypothesis.label === other.belief.hypothesis.label &&
    overlaps(definite(one.belief, until), definite(other.belief, until))
  );
}

function isSameTail(one: Shown, other: Shown): boolean {
  return (
    one.isTail === true &&
    other.isTail === true &&
    Math.abs(one.belief.span.start - other.belief.span.start) < TOLERANCE &&
    Math.abs((one.belief.span.end ?? 0) - (other.belief.span.end ?? 0)) <
      TOLERANCE &&
    rootOf(one.belief.hypothesis.label) ===
      rootOf(other.belief.hypothesis.label)
  );
}

/** Finds the chords a reading rests on, directly or through the readings it rests on, by id. */
function chordsUnderFinder(
  analysis: Analysis,
  eventIndex: number,
): (id: string) => readonly string[] {
  const found = new Map<string, readonly string[]>();
  const chordsUnder = (id: string, depth: number): readonly string[] => {
    const known = found.get(id);
    if (known !== undefined) return known;
    const chords = groundIdsAt(analysis, eventIndex, id).flatMap((ground) => {
      const layer = hypothesisOf(analysis, ground)?.layer;
      if (layer === "Harmony") return [ground];
      return layer === "Function" && depth < MOST_LEVELS
        ? chordsUnder(ground, depth + 1)
        : [];
    });
    found.set(id, chords);
    return chords;
  };
  return (id) => chordsUnder(id, 0);
}

/** How many readings of the numerals lane may lie between a reading and its chords: a cadential six-four rests on numerals, which rest on chords. */
const MOST_LEVELS = 2;

function standingOrder(belief: Belief): number {
  return belief.standing === "Live" ? 0 : 1;
}

function lengthOf(belief: Belief, until: number): number {
  return (belief.span.end ?? until) - belief.span.start;
}

function definite(
  belief: Belief,
  until: number,
): Readonly<{ start: number; end: number }> {
  return { start: belief.span.start, end: belief.span.end ?? until };
}

/** The root of a chord symbol such as "F♯ø7/A". */
function rootOf(label: string): string {
  return /^[A-G][♯♭𝄪𝄫]?/u.exec(label)?.[0] ?? label;
}

/** The chord a symbol such as "F♯ø7/A" names, without its bass. */
function chordOf(label: string): string {
  return label.replace(/\/[A-G][♯♭𝄪𝄫]*$/u, "");
}

const TOLERANCE = 1 / 1024;
