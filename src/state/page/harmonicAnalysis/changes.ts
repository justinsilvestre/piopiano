/**
 * What the analysis page lists as the changes an event made: first the changes to the way of hearing the passage that is followed,
 * which are the event's main news, and then the changes to the other readings, with what the note answered of what that way of hearing expected. The way of hearing followed is the most likely one
 * that takes the chosen reading, if one is chosen (see `interpretationFollowed`).
 */

import { sortBy } from "#core/compare.ts";
import { equals } from "#core/equals.ts";
import { keptRecently } from "#core/keptRecently.ts";
import type {
  Analysis,
  Evidence,
  Hypothesis,
  RevisionKind,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Change,
  changesAt,
  heardUntil,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";
import type { ExpectationShown } from "#state/harmonicAnalysis/hearing.ts";
import { mostLikelyInterpretationAt } from "#state/harmonicAnalysis/interpretation.ts";
import { spanLabel } from "#state/harmonicAnalysis/position.ts";
import { isAboveTheBassFinder } from "#state/page/harmonicAnalysis/bassDrawn.ts";
import { isBassReading } from "#state/page/harmonicAnalysis/bassNotes.ts";
import { grouped } from "#state/page/harmonicAnalysis/changeGroups.ts";
import { closingReasonsNamed } from "#state/page/harmonicAnalysis/closingReasons.ts";
import {
  expectationsAt,
  rootFollowed,
} from "#state/page/harmonicAnalysis/hearing.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysis/interpretations.ts";

export type ChangeList = Readonly<{
  /** The changes to the readings of the way of hearing the passage that is followed, as it was before the event or is after it. */
  main: readonly ChangeGroup[];
  /** The changes to the other readings, from the likeliest reading down. */
  others: readonly ChangeGroup[];
  /** How many of the others are listed until all are asked for: those with some likelihood, up to a few. */
  othersListedAtFirst: number;
  /**
   * What the note answered of what the way of hearing followed expected, met or gone against.
   * Expectations bear on no reading's likelihood, so they are listed apart from the changes to readings.
   */
  answers: readonly ExpectationShown[];
  /** Whether the way of hearing followed is a less likely one, taken for the reading chosen, rather than the most likely. */
  followsAlternative: boolean;
}>;

/** What an event did to one reading, with what it did to the readings that only followed that one. */
export type ChangeGroup = Readonly<{
  line: ChangeLine;
  followers: readonly ChangeLine[];
}>;

/** What an event did to one reading, as the page lists it. */
export type ChangeLine = Readonly<{
  hypothesis: Hypothesis;
  /** The kinds of the event's revisions of the reading, in order, and the one of them that tells most, which heads the line. */
  kinds: readonly RevisionKind[];
  kind: RevisionKind;
  /** The reasons for those revisions, each once. */
  evidence: readonly Evidence[];
  /** How likely the reading was before the event and is after it. */
  before: number;
  after: number;
  /** Where in the passage the reading lies, such as "Measures 1–3". */
  place: string;
  /** Whether the reading is new and yet about music heard before the event. Every other change is to a reading of music heard before. */
  looksBack: boolean;
}>;

export function changeList(
  analysis: Analysis,
  eventIndex: number,
  chosenId?: string,
): ChangeList {
  const key = keyOf(eventIndex, chosenId);
  return keptRecently(listsOf(analysis), key, LISTS_KEPT, () => {
    const list = listWorkedOut(analysis, eventIndex, chosenId);
    countsOf(analysis).set(key, countOf(list));
    return list;
  });
}

/**
 * For each note heard up to the cursor, how many readings it changed in the way of hearing followed, counting those that only follow another.
 * Working this out for every note of a long passage at once takes long, so a note before the cursor is counted only once its changes
 * have been worked out, as they are when the cursor reaches it. A note not counted is undefined.
 */
export function changeCounts(
  analysis: Analysis,
  chosenId: string | undefined,
  eventIndex: number,
): readonly (number | undefined)[] {
  changeList(analysis, eventIndex, chosenId);
  const known = countsOf(analysis);
  return analysis.events.map((_, index) =>
    index <= eventIndex ? known.get(keyOf(index, chosenId)) : undefined,
  );
}

function countOf(list: ChangeList): number {
  return list.main.reduce(
    (count, group) => count + 1 + group.followers.length,
    0,
  );
}

function listsOf(analysis: Analysis): Map<string, ChangeList> {
  const known = listsByAnalysis.get(analysis) ?? new Map<string, ChangeList>();
  listsByAnalysis.set(analysis, known);
  return known;
}

function countsOf(analysis: Analysis): Map<string, number> {
  const known = countsByAnalysis.get(analysis) ?? new Map<string, number>();
  countsByAnalysis.set(analysis, known);
  return known;
}

function keyOf(eventIndex: number, chosenId: string | undefined): string {
  return JSON.stringify([eventIndex, chosenId]);
}

/** The change lists most recently worked out, and the count of changes of every list worked out so far, which the dots under the score show. */
const listsByAnalysis = new WeakMap<Analysis, Map<string, ChangeList>>();
const countsByAnalysis = new WeakMap<Analysis, Map<string, number>>();
const LISTS_KEPT = 16;

/** How many changes to other readings are listed until all are asked for, since a busy event can change dozens. */
const OTHERS_LISTED_AT_FIRST = 5;

function listWorkedOut(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
): ChangeList {
  const lines = linesAt(analysis, eventIndex);
  const mainIds = followedIdsAround(analysis, eventIndex, chosenId);
  const groupsOf = (tier: readonly ChangeLine[]) =>
    grouped(analysis, eventIndex, tier);
  const others = sortBy(
    ({ line }) => -likelihoodAround(line),
    groupsOf(lines.filter((line) => !mainIds.has(line.hypothesis.id))),
  );
  const inTheRunning = others.filter(({ line }) => likelihoodAround(line) > 0);
  return {
    main: groupsOf(lines.filter((line) => mainIds.has(line.hypothesis.id))),
    others,
    othersListedAtFirst: Math.min(OTHERS_LISTED_AT_FIRST, inTheRunning.length),
    answers: answersAt(analysis, eventIndex, chosenId),
    followsAlternative:
      interpretationFollowed(analysis, eventIndex, chosenId) !==
      mostLikelyInterpretationAt(analysis, eventIndex),
  };
}

function answersAt(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
): readonly ExpectationShown[] {
  const rootId = rootFollowed(analysis, eventIndex, chosenId);
  return expectationsAt(analysis, eventIndex, rootId).filter(
    (expectation) =>
      expectation.answeredAt === eventIndex &&
      (expectation.outcome === "Met" || expectation.outcome === "GoneAgainst"),
  );
}

function likelihoodAround(line: ChangeLine): number {
  return Math.max(line.before, line.after);
}

/** The readings of the way of hearing followed before the event, together with those after it. */
function followedIdsAround(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
): ReadonlySet<string> {
  const idsAt = (index: number) =>
    index < 0
      ? []
      : (interpretationFollowed(analysis, index, chosenId)?.memberIds ?? []);
  return new Set([...idsAt(eventIndex - 1), ...idsAt(eventIndex)]);
}

/** One line for each reading the event revised, in the order of their first revisions, with the readings that only came to an end last. */
function linesAt(
  analysis: Analysis,
  eventIndex: number,
): readonly ChangeLine[] {
  const changesOf = new Map<string, Change[]>();
  for (const change of changesAt(analysis, eventIndex))
    changesOf.set(change.hypothesis.id, [
      ...(changesOf.get(change.hypothesis.id) ?? []),
      change,
    ]);
  const isAbove = isAboveTheBassFinder(analysis, eventIndex);
  const lines = [...changesOf.values()]
    .filter(([first]) => !isOnlyAboveTheBass(first?.hypothesis, isAbove))
    .map((changes) => lineOf(analysis, eventIndex, changes));
  return [...lines.filter(isNews), ...lines.filter(isEnding)];
}

/**
 * Whether the hypothesis is a reading of the bass whose notes all lie above the real bass of their chords, as the Voices row draws them:
 * they only fill in the chord over its real bass (Kostka, Payne & Almén, p. 115), so the panel announces no bass for them.
 */
function isOnlyAboveTheBass(
  hypothesis: Hypothesis | undefined,
  isAbove: (noteId: number | undefined) => boolean,
): boolean {
  const noteIds = hypothesis?.noteIds ?? [];
  return (
    hypothesis !== undefined &&
    isBassReading(hypothesis) &&
    noteIds.length > 0 &&
    noteIds.every(isAbove)
  );
}

function lineOf(
  analysis: Analysis,
  eventIndex: number,
  changes: readonly Change[],
): ChangeLine {
  const first = changes[0] as Change;
  const last = changes.at(-1) as Change;
  const onset = analysis.events[eventIndex]?.onset ?? 0;
  const evidence = closingReasonsNamed(
    analysis,
    eventIndex,
    first.hypothesis,
    changes.flatMap((change) => change.revision.evidence),
  );
  const kinds = changes.map((change) => change.revision.kind);
  const kind =
    sortBy((each) => KIND_ORDER.indexOf(each), kinds)[0] ?? "Boundary";
  return {
    hypothesis: first.hypothesis,
    kinds,
    kind,
    evidence: evidence.filter(
      (each, index) =>
        evidence.findIndex((other) => equals(other, each)) === index,
    ),
    before: first.before,
    after: last.after,
    place: spanLabel(
      analysis,
      spanUntil(last.span, heardUntil(analysis, eventIndex)),
    ),
    looksBack: kind === "Emergence" && last.span.start < onset - TOLERANCE,
  };
}

const TOLERANCE = 1 / 1024;

/**
 * The kinds of revision from the one that tells most about a reading down: that it is ruled out, then that it is new or heard differently,
 * then that it gained or lost likelihood, then that it fits its pattern better or worse, and last that its span came to an end.
 */
const KIND_ORDER: readonly RevisionKind[] = [
  "Closure",
  "Emergence",
  "Recontextualization",
  "Reclassification",
  "Recovery",
  "Resegmentation",
  "Strengthening",
  "Weakening",
  "FitGain",
  "FitLoss",
  "Boundary",
];

/** A span coming to its end says little next to the other kinds of change. */
function isEnding(line: ChangeLine): boolean {
  return line.kind === "Boundary";
}

function isNews(line: ChangeLine): boolean {
  return !isEnding(line);
}
