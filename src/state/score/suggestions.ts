/**
 * Proposes a division of a piece into sections, from what the score shows.
 *
 * A section may begin after a double bar or an end-repeat sign, at a start-repeat sign,
 * at a change of key or time signature, after a strong cadence (see `Score.Cadences`),
 * where a passage returns from earlier in the piece (see `Score.Returns`), and right after such a return ends.
 * A place that falls inside a first, second, or later ending moves to the measure after the endings,
 * since the endings belong to the repeated passage they close.
 * Places that would leave a section of a single measure are dropped.
 * The places that remain divide the whole piece into consecutive sections.
 *
 * Each section is named with a letter after its material. A section that begins inside a returning passage
 * takes the letter of the section where that music first appeared, with a prime mark when it returns transposed,
 * changed, or only in part. Every other section takes the next unused letter.
 *
 * Measures are identified by their position in the score, from 0.
 */

import { idiv, modBy } from "#core/basics.ts";
import { sortBy } from "#core/compare.ts";
import * as Dict from "#core/dict.ts";
import { equals } from "#core/equals.ts";
import { map2, unique } from "#core/list.ts";
import * as Cadences from "#state/score/cadences.ts";
import type { Key } from "#state/score/key.ts";
import type { Measure } from "#state/score/measure.ts";
import * as Outline from "#state/score/outline.ts";
import type { Return } from "#state/score/returns.ts";
import * as Returns from "#state/score/returns.ts";
import type { Step } from "#state/score/step.ts";

export type Suggestion = Readonly<{
  first: number;
  last: number;
  letter: string;
  isVariant: boolean;
  reasons: readonly Reason[];
}>;

/** Why a section begins where it does. Measure ranges are inclusive positions. */
export type Reason =
  | { kind: "AfterDoubleBar" }
  | { kind: "AfterRepeatSign" }
  | { kind: "AfterEndings" }
  | { kind: "AtRepeatSign" }
  | { kind: "KeySignatureChanges" }
  | { kind: "TimeSignatureChanges" }
  | { kind: "Returns"; first: number; last: number; shift: number }
  | { kind: "FollowsReturn"; first: number; last: number }
  | { kind: "AfterCadence"; value: Key };

type Place = readonly [number, Reason];

type Start = readonly [number, readonly Reason[]];

/** The suggested sections of a piece, in order, or none when the score shows nothing to divide it by. */
export function suggest(
  measures: readonly Measure[],
  steps: readonly Step[],
): Suggestion[] {
  const outline = Outline.build(measures, steps);
  const returns = Returns.find(outline);
  const lastIndex = Outline.lastIndex(outline);
  const starts = kept(lastIndex, candidates(measures, returns, outline));
  if (starts.length === 0) return [];
  return named(returns, sections(lastIndex, starts));
}

function candidates(
  measures: readonly Measure[],
  returns: readonly Return[],
  outline: Outline.Outline,
): ReadonlyMap<number, readonly Reason[]> {
  const inEndings = endingMeasures(measures);
  const found: Place[] = [
    ...measures.flatMap(marked),
    ...signatureChanges(measures),
    ...returns.flatMap(returnReasons),
    ...Cadences.find(outline).map(
      (cadence): Place => [
        cadence.measure + 1,
        { kind: "AfterCadence", value: cadence.key },
      ],
    ),
  ].map((place) => movedPastEndings(inEndings, place));
  const reasonsByStart = new Map<number, Reason[]>();
  for (const [start, reason] of sortBy(
    ([placeStart, placeReason]) => [placeStart, rank(placeReason)],
    found,
  )) {
    const reasons = reasonsByStart.get(start) ?? [];
    reasons.push(reason);
    reasonsByStart.set(start, reasons);
  }
  return reasonsByStart;
}

/** The positions of the measures that lie inside a first, second, or later ending. */
function endingMeasures(measures: readonly Measure[]): ReadonlySet<number> {
  return new Set(
    measures
      .filter((measure) => measure.ending !== undefined)
      .map((measure) => measure.index),
  );
}

/**
 * Moves a start that falls inside an ending past the endings. A start that was placed right after an end-repeat sign
 * then begins after the endings instead, and its reason says so.
 */
function movedPastEndings(inEndings: ReadonlySet<number>, place: Place): Place {
  const [start, reason] = place;
  const moved = pastEndings(inEndings, start);
  return moved !== start && reason.kind === "AfterRepeatSign"
    ? [moved, { kind: "AfterEndings" }]
    : [moved, reason];
}

/** The first measure at or after a start that lies outside the endings that follow one another there. */
function pastEndings(inEndings: ReadonlySet<number>, start: number): number {
  let position = start;
  while (inEndings.has(position)) position = position + 1;
  return position;
}

/** Orders the reasons for one place, the return of earlier music first, since it also names the section. */
function rank(reason: Reason): number {
  switch (reason.kind) {
    case "Returns":
      return 0;
    case "FollowsReturn":
      return 2;
    default:
      return 1;
  }
}

function marked(measure: Measure): Place[] {
  const places: Place[] = [];
  if (measure.barline !== "Single" && !measure.endsRepeat)
    places.push([measure.index + 1, { kind: "AfterDoubleBar" }]);
  if (measure.endsRepeat)
    places.push([measure.index + 1, { kind: "AfterRepeatSign" }]);
  if (measure.startsRepeat)
    places.push([measure.index, { kind: "AtRepeatSign" }]);
  return places;
}

function signatureChanges(measures: readonly Measure[]): Place[] {
  return map2(
    (previous, measure) => {
      const places: Place[] = [];
      if (previous.keySignature.fifths !== measure.keySignature.fifths)
        places.push([measure.index, { kind: "KeySignatureChanges" }]);
      if (!equals(previous.timeSignature, measure.timeSignature))
        places.push([measure.index, { kind: "TimeSignatureChanges" }]);
      return places;
    },
    measures,
    measures.slice(1),
  ).flat();
}

function returnReasons(return_: Return): Place[] {
  const original = {
    first: return_.original,
    last: return_.original + return_.length - 1,
  };
  return [
    [
      return_.start,
      {
        kind: "Returns",
        first: original.first,
        last: original.last,
        shift: return_.shift,
      },
    ],
    [
      return_.start + return_.length,
      { kind: "FollowsReturn", first: original.first, last: original.last },
    ],
  ];
}

/** The candidate starts, in order, that leave every section at least two measures long. */
function kept(
  lastIndex: number,
  found: ReadonlyMap<number, readonly Reason[]>,
): Start[] {
  const starts: Start[] = [];
  let previous = 0;
  for (const [start, reasons] of Dict.toList(found))
    if (start - previous >= 2 && lastIndex - start >= 1) {
      previous = start;
      starts.push([start, reasons]);
    }
  return starts;
}

function sections(lastIndex: number, starts: readonly Start[]): Suggestion[] {
  const all: Start[] = [[0, []], ...starts];
  const ends = [...starts.map(([start]) => start - 1), lastIndex];
  return map2(
    ([first, reasons], last) => ({
      first,
      last,
      letter: "",
      isVariant: false,
      reasons,
    }),
    all,
    ends,
  );
}

function named(
  returns: readonly Return[],
  suggestions: readonly Suggestion[],
): Suggestion[] {
  let earlier: readonly Suggestion[] = [];
  for (const suggestion of suggestions)
    earlier = nameNext(returns, suggestion, earlier);
  return [...earlier].reverse();
}

/** Names a section given the sections before it, latest first. */
function nameNext(
  returns: readonly Return[],
  suggestion: Suggestion,
  earlier: readonly Suggestion[],
): readonly Suggestion[] {
  const return_ = returns.find(
    (each) =>
      each.start <= suggestion.first &&
      suggestion.first < each.start + each.length,
  );
  if (return_ === undefined) return withNewLetter(suggestion, earlier);
  const origin = return_.original + suggestion.first - return_.start;
  const source = earlier.find(
    (section) => section.first <= origin && origin <= section.last,
  );
  if (source === undefined) return withNewLetter(suggestion, earlier);
  return [
    {
      ...suggestion,
      letter: source.letter,
      isVariant: isChangedReturn(return_, origin, source, suggestion),
    },
    ...earlier,
  ];
}

function isChangedReturn(
  return_: Return,
  origin: number,
  source: Suggestion,
  suggestion: Suggestion,
): boolean {
  return (
    return_.shift !== 0 ||
    !return_.exact ||
    origin !== source.first ||
    source.last - source.first !== suggestion.last - suggestion.first
  );
}

function withNewLetter(
  suggestion: Suggestion,
  earlier: readonly Suggestion[],
): readonly Suggestion[] {
  const used = unique(earlier.map((section) => section.letter)).length;
  return [{ ...suggestion, letter: letterAt(used) }, ...earlier];
}

function letterAt(position: number): string {
  return position < 26
    ? String.fromCharCode("A".charCodeAt(0) + position)
    : letterAt(idiv(position, 26) - 1) + letterAt(modBy(26, position));
}

/** The section's name as a form letter, such as "A" or "A′" for a changed return of A. */
export function formLabel(suggestion: Suggestion): string {
  return suggestion.isVariant ? `${suggestion.letter}′` : suggestion.letter;
}
