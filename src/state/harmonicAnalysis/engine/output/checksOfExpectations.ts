/**
 * Checks of a run of the engine that need no expert analysis to compare against, read off the expectations a way of hearing holds.
 * Where a rule that its source words as "almost always" is gone against, the engine has more likely misheard a chord or a voice
 * than the composer has broken the rule, so each such place is one to inspect.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type Expectation,
  type Ground,
  type Outcome,
  strengthOf,
} from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import {
  expectationsHeard,
  type HeardExpectation,
} from "#state/harmonicAnalysis/engine/expectations/expectationsHeard.ts";
import type { RankedKind } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";
import {
  likeliestWayOfHearing,
  type WayOfHearing,
  wayOfHearingThrough,
} from "#state/harmonicAnalysis/engine/ranking/wayOfHearing.ts";
import type { Strength } from "#state/harmonicAnalysis/patterns/generalRule.ts";

/** How often the music met, went against, released, left to lapse, or has yet to answer the expectations that rest on one rule or one condition of a definition. */
export type ScoreLine = Readonly<{
  /** The id of the general rule, or of the pattern whose definition holds the condition. */
  groundId: string;
  /** How strongly the rule's source words it, where it is a rule and the source says. */
  strength: Strength | undefined;
  counts: Counts;
}>;

export type Counts = Readonly<Record<Outcome | "Open", number>>;

const NONE: Counts = {
  Met: 0,
  GoneAgainst: 0,
  Released: 0,
  Lapsed: 0,
  Open: 0,
};

/** The expectations a way of hearing holds, counted by what they rest on, in the order each ground first appears. */
export function scorecardOf(
  held: readonly HeardExpectation[],
): readonly ScoreLine[] {
  const lines = new Map<string, ScoreLine>();
  for (const { expectation, answer } of held) {
    const groundId = groundIdOf(expectation.ground);
    const line = lines.get(groundId) ?? {
      groundId,
      strength: strengthOf(expectation),
      counts: NONE,
    };
    const outcome = answer?.outcome ?? "Open";
    lines.set(groundId, {
      ...line,
      counts: { ...line.counts, [outcome]: line.counts[outcome] + 1 },
    });
  }
  return [...lines.values()];
}

/** The id of the rule or pattern an expectation rests on. */
export function groundIdOf(ground: Ground): string {
  return ground.kind === "Tendency" ? ground.rule.id : ground.pattern.id;
}

/** The counts of all the lines together. */
export function totalOf(lines: readonly ScoreLine[]): Counts {
  return lines.reduce(
    (sum, { counts }) => ({
      Met: sum.Met + counts.Met,
      GoneAgainst: sum.GoneAgainst + counts.GoneAgainst,
      Released: sum.Released + counts.Released,
      Lapsed: sum.Lapsed + counts.Lapsed,
      Open: sum.Open + counts.Open,
    }),
    NONE,
  );
}

/**
 * The counts of the lines whose rules their sources word with the given strength,
 * or with no strength for those that rest on a definition or on a rule its source does not qualify.
 */
export function totalAtStrength(
  lines: readonly ScoreLine[],
  strength: Strength | undefined,
): Counts {
  return totalOf(lines.filter((line) => line.strength === strength));
}

/** The expectations that the music went against under the way of hearing, of the rules their sources word as "almost always". */
export function goneAgainstStrongly(
  held: readonly HeardExpectation[],
): readonly Expectation[] {
  return held
    .filter(
      ({ expectation, answer }) =>
        answer?.outcome === "GoneAgainst" &&
        strengthOf(expectation) === "AlmostAlways",
    )
    .map(({ expectation }) => expectation);
}

/** A rival way of hearing, named by the hypothesis off the best path that it takes, with how the music answered what it expects. */
export type RivalScore = Readonly<{
  kind: RankedKind;
  hypothesisId: string;
  /** How far the rival's path falls behind the best path of its layer, in the units of the ranking's costs. */
  shortfall: number;
  lines: readonly ScoreLine[];
}>;

/** How the music answered the expectations of the likeliest way of hearing after the snapshot. */
export function likeliestScoreOf(snapshot: Snapshot): readonly ScoreLine[] {
  return scoreUnder(snapshot, likeliestWayOfHearing(snapshot.rankings));
}

/** How the music answered the expectations of each rival way of hearing after the snapshot, as evidence apart from the ranking's costs. */
export function rivalScoresOf(snapshot: Snapshot): readonly RivalScore[] {
  const kinds = Object.keys(snapshot.rankings) as RankedKind[];
  return kinds.flatMap((kind) =>
    (snapshot.rankings[kind]?.alternatives ?? []).flatMap((rival) => {
      const way = wayOfHearingThrough(snapshot.rankings, rival.id);
      return way === undefined
        ? []
        : [
            {
              kind,
              hypothesisId: rival.id,
              shortfall: rival.shortfall,
              lines: scoreUnder(snapshot, way),
            },
          ];
    }),
  );
}

function scoreUnder(
  snapshot: Snapshot,
  way: WayOfHearing,
): readonly ScoreLine[] {
  return scorecardOf(
    expectationsHeard(snapshot.expectations, snapshot.hypotheses, way),
  );
}
