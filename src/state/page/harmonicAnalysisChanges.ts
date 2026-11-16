/**
 * What the analysis page lists as the changes an event made: first the changes to the most likely way of hearing the passage,
 * which are the event's main news, and then the changes to the other readings.
 */
import { sortBy } from "#core/compare.ts";
import { equals } from "#core/equals.ts";
import {
  type Analysis,
  type Evidence,
  groundIdsAt,
  type Hypothesis,
  type RevisionKind,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Change,
  changesAt,
  heardUntil,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";
import { interpretationsAt } from "#state/harmonicAnalysis/interpretation.ts";
import { spanLabel } from "#state/harmonicAnalysis/position.ts";

export type ChangeList = Readonly<{
  /** The changes to the readings of the most likely way of hearing the passage, as it was before the event or is after it. */
  main: readonly ChangeGroup[];
  /** The changes to the other readings, from the likeliest reading down. */
  others: readonly ChangeGroup[];
  /** How many of the others are listed until all are asked for: those with some likelihood, up to a few. */
  othersListedAtFirst: number;
}>;

/** What an event did to one reading, with what it did to the readings that only followed that one. */
export type ChangeGroup = Readonly<{
  line: ChangeLine;
  followers: readonly ChangeLine[];
}>;

/** What an event did to one reading, as the page lists it. */
export type ChangeLine = Readonly<{
  hypothesis: Hypothesis;
  /** The kinds of the event's revisions of the reading, in order. */
  kinds: readonly RevisionKind[];
  /** The reasons for those revisions, each once. */
  evidence: readonly Evidence[];
  /** How likely the reading was before the event and is after it. */
  before: number;
  after: number;
  /** Where in the passage the reading lies, such as "Measures 1–3". */
  place: string;
  /** Whether the reading is about music heard before the event. */
  looksBack: boolean;
}>;

export function changeList(analysis: Analysis, eventIndex: number): ChangeList {
  const known = listsByAnalysis.get(analysis) ?? new Map<number, ChangeList>();
  listsByAnalysis.set(analysis, known);
  const found = known.get(eventIndex) ?? listWorkedOut(analysis, eventIndex);
  known.set(eventIndex, found);
  return found;
}

const listsByAnalysis = new WeakMap<Analysis, Map<number, ChangeList>>();

/** How many changes to other readings are listed until all are asked for, since a busy event can change dozens. */
const OTHERS_LISTED_AT_FIRST = 5;

function listWorkedOut(analysis: Analysis, eventIndex: number): ChangeList {
  const lines = linesAt(analysis, eventIndex);
  const mainIds = mostLikelyIdsAround(analysis, eventIndex);
  const groupsOf = (tier: readonly ChangeLine[]) =>
    grouped(tier, leaderFinder(analysis, eventIndex, tier));
  const others = sortBy(
    ({ line }) => -likelihoodAround(line),
    groupsOf(lines.filter((line) => !mainIds.has(line.hypothesis.id))),
  );
  const inTheRunning = others.filter(({ line }) => likelihoodAround(line) > 0);
  return {
    main: groupsOf(lines.filter((line) => mainIds.has(line.hypothesis.id))),
    others,
    othersListedAtFirst: Math.min(OTHERS_LISTED_AT_FIRST, inTheRunning.length),
  };
}

function likelihoodAround(line: ChangeLine): number {
  return Math.max(line.before, line.after);
}

/** The readings of the most likely way of hearing the passage before the event, together with those after it. */
function mostLikelyIdsAround(
  analysis: Analysis,
  eventIndex: number,
): ReadonlySet<string> {
  const idsAt = (index: number) =>
    index < 0 ? [] : (interpretationsAt(analysis, index)[0]?.memberIds ?? []);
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
  const lines = [...changesOf.values()].map((changes) =>
    lineOf(analysis, eventIndex, changes),
  );
  return [...lines.filter(isNews), ...lines.filter(isEnding)];
}

function lineOf(
  analysis: Analysis,
  eventIndex: number,
  changes: readonly Change[],
): ChangeLine {
  const first = changes[0] as Change;
  const last = changes.at(-1) as Change;
  const onset = analysis.events[eventIndex]?.onset ?? 0;
  const evidence = changes.flatMap((change) => change.revision.evidence);
  return {
    hypothesis: first.hypothesis,
    kinds: changes.map((change) => change.revision.kind),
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
    looksBack: last.span.start < onset - TOLERANCE,
  };
}

const TOLERANCE = 1 / 1024;

/** A span coming to its end says little next to the other kinds of change. */
function isEnding(line: ChangeLine): boolean {
  return line.kinds.every((kind) => kind === "Boundary");
}

function isNews(line: ChangeLine): boolean {
  return !isEnding(line);
}

/**
 * Finds the reading whose change a line follows, among the given lines. A change follows another when all its evidence came
 * through the other's reading, or when its reading needs everything it rests on and it has no evidence beyond that of the same
 * kind of change to one of those readings, as the parts of a phrase are new when the phrase is.
 */
function leaderFinder(
  analysis: Analysis,
  eventIndex: number,
  lines: readonly ChangeLine[],
): (line: ChangeLine) => string | undefined {
  const lineOf = new Map(lines.map((line) => [line.hypothesis.id, line]));
  const sourceOf = (line: ChangeLine) => {
    const [via, ...others] = new Set(line.evidence.map((each) => each.via));
    return others.length === 0 ? via : undefined;
  };
  const adds = (line: ChangeLine, ground: ChangeLine | undefined) =>
    ground === undefined ||
    !line.kinds.some((kind) => ground.kinds.includes(kind)) ||
    line.evidence.some(
      (each) => !ground.evidence.some((other) => equals(other, each)),
    );
  const groundRepeated = (line: ChangeLine) =>
    (line.hypothesis.dependence ?? "All") === "All"
      ? groundIdsAt(analysis, eventIndex, line.hypothesis.id).find(
          (ground) => !adds(line, lineOf.get(ground)),
        )
      : undefined;
  return (line) => {
    const source = sourceOf(line);
    const isLed =
      source !== undefined &&
      source !== line.hypothesis.id &&
      lineOf.has(source);
    return isLed ? source : groundRepeated(line);
  };
}

/** The lines that follow no other line, each with the lines that follow it, directly or through a line that follows it. */
function grouped(
  lines: readonly ChangeLine[],
  leaderOf: (line: ChangeLine) => string | undefined,
): readonly ChangeGroup[] {
  const leaders = new Map(
    lines.map((line) => [line.hypothesis.id, leaderOf(line)]),
  );
  const topOf = (id: string, seen: readonly string[] = []): string => {
    const leader = leaders.get(id);
    return leader === undefined || seen.includes(leader)
      ? id
      : topOf(leader, [...seen, id]);
  };
  const tops = new Map(
    lines.map((line) => [line.hypothesis.id, topOf(line.hypothesis.id)]),
  );
  return lines
    .filter((line) => tops.get(line.hypothesis.id) === line.hypothesis.id)
    .map((line) => ({
      line,
      followers: lines.filter(
        (other) =>
          other !== line &&
          tops.get(other.hypothesis.id) === line.hypothesis.id,
      ),
    }));
}
