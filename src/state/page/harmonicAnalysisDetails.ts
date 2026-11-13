/** What the analysis page says in words beside the timeline: the changes the current event made, and the story of the chosen hypothesis. */
import {
  type Analysis,
  dependentIdsOf,
  type Hypothesis,
  hypothesisOf,
  rivalIdsOf,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefOf,
  type Change,
  changesAt,
  historyOf,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";
import { spanLabel, TOLERANCE } from "#state/harmonicAnalysis/position.ts";
import { heardUntil } from "#state/page/harmonicAnalysisTimeline.ts";

/** The revisions an event made, as the page lists them. */
export type ChangeLine = Readonly<{
  change: Change;
  /** Where in the passage the revised hypothesis lies, such as "Measures 1–3". */
  place: string;
  /** Whether the revision is about music heard before the current event. */
  looksBack: boolean;
}>;

export function changeLines(
  analysis: Analysis,
  eventIndex: number,
): readonly ChangeLine[] {
  const onset = analysis.events[eventIndex]?.onset ?? 0;
  const until = heardUntil(analysis, eventIndex);
  const lines = changesAt(analysis, eventIndex).map((change) => ({
    change,
    place: spanLabel(analysis.measures, spanUntil(change.span, until)),
    looksBack: change.span.start < onset - TOLERANCE,
  }));
  return [...lines.filter(isNews), ...lines.filter((line) => !isNews(line))];
}

/** A revision of an event, with the revisions that only follow from it. */
export type ChangeGroup = Readonly<{
  line: ChangeLine;
  followers: readonly ChangeLine[];
}>;

/**
 * The revisions an event made, each with those that follow from it gathered beneath:
 * a revision follows from another when all its evidence came through the other's hypothesis.
 */
export function changeGroups(
  analysis: Analysis,
  eventIndex: number,
): readonly ChangeGroup[] {
  const lines = changeLines(analysis, eventIndex);
  const changedIds = new Set(lines.map((line) => line.change.hypothesis.id));
  const leaderOf = (line: ChangeLine): string | undefined => {
    const [first, ...rest] = line.change.revision.evidence;
    const via = first?.via;
    const isFollower =
      via !== undefined &&
      via !== line.change.hypothesis.id &&
      changedIds.has(via) &&
      rest.every((evidence) => evidence.via === via);
    return isFollower ? via : undefined;
  };
  const leaders = new Map(
    lines.map((line) => [line.change.hypothesis.id, leaderOf(line)]),
  );
  const topOf = (id: string, seen: readonly string[] = []): string => {
    const leader = leaders.get(id);
    return leader === undefined || seen.includes(leader)
      ? id
      : topOf(leader, [...seen, id]);
  };
  const tops = lines.filter(
    (line, index) =>
      topOf(line.change.hypothesis.id) === line.change.hypothesis.id &&
      lines.findIndex(
        (other) => other.change.hypothesis.id === line.change.hypothesis.id,
      ) === index,
  );
  const repeats = lines.filter(
    (line) =>
      !tops.includes(line) &&
      topOf(line.change.hypothesis.id) === line.change.hypothesis.id,
  );
  return [...tops, ...repeats].map((line) => ({
    line,
    followers: tops.includes(line)
      ? lines.filter(
          (other) =>
            other.change.hypothesis.id !== line.change.hypothesis.id &&
            topOf(other.change.hypothesis.id) === line.change.hypothesis.id,
        )
      : [],
  }));
}

/** A span coming to its end says little, so those revisions are listed after the others. */
function isNews(line: ChangeLine): boolean {
  return line.change.revision.kind !== "Boundary";
}

export type Details = Readonly<{
  hypothesis: Hypothesis;
  /** Absent while the hypothesis has not been proposed yet at the current event. */
  held: Held | undefined;
}>;

export type Held = Readonly<{
  belief: Belief;
  place: string;
  /** Its revisions so far, oldest first. */
  history: readonly Change[];
  /** The hypotheses proposed so far that it takes for granted, that take it for granted, and that it competes with. */
  restsOn: readonly Belief[];
  carries: readonly Belief[];
  rivals: readonly Belief[];
}>;

export function detailsOf(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
): Details | undefined {
  const hypothesis =
    chosenId === undefined ? undefined : hypothesisOf(analysis, chosenId);
  if (hypothesis === undefined) return undefined;
  const belief = beliefOf(analysis, hypothesis.id, eventIndex);
  const among = (ids: readonly string[]) =>
    ids.flatMap((id) => beliefOf(analysis, id, eventIndex) ?? []);
  return {
    hypothesis,
    held: belief && {
      belief,
      place: spanLabel(
        analysis.measures,
        spanUntil(belief.span, heardUntil(analysis, eventIndex)),
      ),
      history: historyOf(analysis, hypothesis.id, eventIndex),
      restsOn: among(hypothesis.dependsOn ?? []),
      carries: among(dependentIdsOf(analysis, hypothesis.id)),
      rivals: among(rivalIdsOf(analysis, hypothesis.id)),
    },
  };
}

/**
 * A hypothesis's support after each event from the one that proposed it to the given one,
 * as points of a chart: the event's index and the support from then until the next point.
 */
export function supportCurve(
  history: readonly Change[],
  eventIndex: number,
): readonly (readonly [eventIndex: number, support: number])[] {
  const points = history.map(
    (change) => [change.eventIndex, change.after] as const,
  );
  const last = points[points.length - 1];
  return last === undefined ? [] : [...points, [eventIndex + 1, last[1]]];
}

/** A chart of a whole piece would squeeze one hypothesis's life into a sliver, so the chart of a long piece shows this many events around it. */
const CHART_EVENTS = 96;

/**
 * The events a hypothesis's support chart spans, as the first and the one after the last:
 * all of a short analysis, and otherwise a run that begins where the hypothesis was proposed and takes in the current event.
 */
export function chartRange(
  analysis: Analysis,
  history: readonly Change[],
  eventIndex: number,
): readonly [first: number, end: number] {
  const count = analysis.events.length;
  const first = history[0]?.eventIndex ?? 0;
  return count <= CHART_EVENTS
    ? [0, count]
    : [first, Math.min(count, Math.max(first + CHART_EVENTS, eventIndex + 1))];
}
