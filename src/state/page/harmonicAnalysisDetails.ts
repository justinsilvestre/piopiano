/** What the analysis page says in words beside the timeline: the changes the current event made, and the story of the chosen hypothesis. */
import {
  type Analysis,
  dependentIdsAt,
  groundIdsAt,
  type Hypothesis,
  hypothesisOf,
  rivalIdsOf,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefIn,
  beliefsAt,
  type Change,
  changesAt,
  heardUntil,
  historyOf,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";
import { spanLabel } from "#state/harmonicAnalysis/position.ts";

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
    place: spanLabel(analysis, spanUntil(change.span, until)),
    looksBack: change.span.start < onset - TOLERANCE,
  }));
  return [...lines.filter(isNews), ...lines.filter((line) => !isNews(line))];
}

/** How many of an event's changes are listed until all of them are asked for, since a busy event can make hundreds. */
export const CHANGES_LISTED_AT_FIRST = 25;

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
  const known = changeGroupsByAnalysis.get(analysis) ?? new Map();
  changeGroupsByAnalysis.set(analysis, known);
  const found = known.get(eventIndex) ?? groupsWorkedOut(analysis, eventIndex);
  known.set(eventIndex, found);
  return found;
}

const changeGroupsByAnalysis = new WeakMap<
  Analysis,
  Map<number, readonly ChangeGroup[]>
>();

function groupsWorkedOut(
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
  /** The rivals the notes have ruled out. */
  ruledOut: readonly Belief[];
}>;

export function detailsOf(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
): Details | undefined {
  const hypothesis =
    chosenId === undefined ? undefined : hypothesisOf(analysis, chosenId);
  if (hypothesis === undefined) return undefined;
  const beliefs = beliefsAt(analysis, eventIndex);
  const belief = beliefs.find((each) => each.hypothesis.id === hypothesis.id);
  const among = (ids: readonly string[]) =>
    beliefs.filter((each) => ids.includes(each.hypothesis.id));
  return {
    hypothesis,
    held: belief && {
      belief,
      place: spanLabel(
        analysis,
        spanUntil(belief.span, heardUntil(analysis, eventIndex)),
      ),
      history: historyOf(analysis, hypothesis.id, eventIndex),
      restsOn: among(groundIdsAt(analysis, eventIndex, hypothesis.id)),
      carries: among(dependentIdsAt(analysis, eventIndex, hypothesis.id)),
      rivals: among(rivalIdsOf(analysis, hypothesis.id)).filter(
        (each) => each.standing !== "RuledOut",
      ),
      ruledOut: among(rivalIdsOf(analysis, hypothesis.id)).filter(
        (each) => each.standing === "RuledOut",
      ),
    },
  };
}

/**
 * How likely a hypothesis was after each event from the one that proposed it to the given one, as points of a chart:
 * the index of each event that changed its likelihood, and the likelihood from then until the next point.
 */
export function likelihoodCurve(
  analysis: Analysis,
  hypothesisId: string,
  eventIndex: number,
): readonly (readonly [eventIndex: number, likelihood: number])[] {
  const points: (readonly [number, number])[] = [];
  for (let index = 0; index <= eventIndex; index++) {
    const likelihood = beliefIn(analysis, hypothesisId, index)?.likelihood;
    if (likelihood !== undefined && likelihood !== points.at(-1)?.[1])
      points.push([index, likelihood]);
  }
  const last = points.at(-1);
  return last === undefined ? [] : [...points, [eventIndex + 1, last[1]]];
}

const TOLERANCE = 1 / 1024;
