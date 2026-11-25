/**
 * Phrases. A phrase opens at the start of the passage, where any phrase found before it ended, or on that phrase's goal chord where the two may overlap, and ends with a cadence:
 * one phrase is heard for each cadence goal that begins after it starts, at least the assumed fewest measures later.
 * Since both books define a phrase by its cadence, every cadence other than an evaded one may end one; the phrase ends with the cadence's goal chord.
 * Its fit is the share of its conditions it meets: ending with a cadence, holding no other cadence that ends inside it,
 * not beginning again as it began right after a cadence inside it, not beginning again as it began at its own goal,
 * the melody pausing where it ends, and ending with a structural cadence rather than only an interior one (Kostka, Payne & Almén, pp. 147–148).
 * Such a return of the opening marks the start of the second phrase of a parallel period (Kostka, Payne & Almén, p. 164),
 * by far the most common kind of period (Burstein & Straus, p. 484), and only sometimes does a phrase's last note begin the next (Kostka, p. 152).
 * Where the goal arrives at a measure's downbeat or within the beat after it, though, the next phrase may begin on the goal chord itself
 * (Rothstein, Phrase Rhythm in Tonal Music, pp. 44, 48; see `phraseStarts.ts`), so a return there counts nothing against the phrase.
 * Overlapping phrases are common in transitions (Kostka, Payne & Almén, p. 347) and between a sonata's first theme and its transition (Burstein & Straus, p. 515).
 * A cadence inside counts against a phrase only where its goal begins after the phrase does, and where a phrase ending with it
 * would be no less typical in its length and its goal's beat than the phrase itself: otherwise the music is better heard going on past it.
 * Nor does a half cadence whose V goes straight on within its beat with no pause in the melody count inside a phrase, or as passed by one under way,
 * since its V does not end a group (see `dominantGoingOn.ts`); a phrase may still end with it.
 * Nor does an imperfect authentic cadence that the phrase runs on through to a perfect one in the same key, without beginning again as it began (see `wayStationCadence.ts`).
 * A phrase also ends where the melody pauses: phrase boundaries are heard at long notes and rests
 * (the gap rule of Temperley, The Cognition of Basic Musical Structures, 2001, chapter 3).
 * From the start of the passage, and from where each phrase ends, a phrase under way is heard as well: one that has begun and not yet reached its cadence.
 * Cadenced groups, the higher level of grouping (see `groupingLevels.ts`), are found in the same way from the structural cadences where a likely phrase ends,
 * with only a structural cadence counting against one it ends inside, and with no condition on the kind of cadence at the goal, which is structural by definition.
 */

import { equals } from "#core/equals.ts";
import { assumptions } from "#state/harmonicAnalysis/engine/assumptions.ts";
import { withLost } from "#state/harmonicAnalysis/engine/derived.ts";
import type {
  CadenceHypothesis,
  GroupingHypothesis,
  Hypothesis,
  PhraseHypothesis,
  Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isCadenceOnChordBehind } from "#state/harmonicAnalysis/engine/layers/cadences/cadenceOnChordBehind.ts";
import { isHeardAsGoal } from "#state/harmonicAnalysis/engine/layers/cadences/cadenceStanding.ts";
import { isDominantGoingStraightOn } from "#state/harmonicAnalysis/engine/layers/cadences/dominantGoingOn.ts";
import { isWayStation } from "#state/harmonicAnalysis/engine/layers/cadences/wayStationCadence.ts";
import {
  cadencedGroupLevel,
  type GroupingLevel,
  phraseLevel,
} from "#state/harmonicAnalysis/engine/layers/phrases/groupingLevels.ts";
import {
  isSameBeginning,
  openingAt,
} from "#state/harmonicAnalysis/engine/layers/phrases/melodicMatch.ts";
import { pausesBefore } from "#state/harmonicAnalysis/engine/layers/phrases/melodicPause.ts";
import {
  isLongEnoughForPhrase,
  measuresBetween,
} from "#state/harmonicAnalysis/engine/layers/phrases/phraseLength.ts";
import {
  innerCadencesFinder,
  phraseKeptOr,
} from "#state/harmonicAnalysis/engine/layers/phrases/phraseReuse.ts";
import {
  endsFollowedBeyond,
  type Goals,
  isClosedUnitOf,
  isOverlapAllowedAt,
  overlapStarts,
  phraseStarts,
} from "#state/harmonicAnalysis/engine/layers/phrases/phraseStarts.ts";
import { postcadentialUnits } from "#state/harmonicAnalysis/engine/layers/phrases/postcadentialUnits.ts";
import {
  type Heard,
  hasStopped,
  lastEventHeard,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { metricWeight } from "#state/harmonicAnalysis/engine/observations/metricWeight.ts";
import type { Observations } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { changedVersions } from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  dependentsOf,
  everyOfKind,
  isListed,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import {
  isPostcadential,
  isStructuralCadence,
} from "#state/harmonicAnalysis/patterns/cadence.ts";

export { phraseConditions } from "#state/harmonicAnalysis/engine/layers/phrases/groupingLevels.ts";

/** The phrases the cadences give, once a cadence or a phrase has changed, and every earlier one they no longer give, closed. */
export function derivedPhrases(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
  bestBefore: ReadonlySet<string>,
): readonly GroupingHypothesis[] {
  return derivedUnits(phraseLevel, heard, hypotheses, { changes, bestBefore });
}

/**
 * The cadenced groups the structural cadences and the phrases ending with them give, once one of them or a group has changed,
 * and every earlier one they no longer give, closed. A group rests on the live phrases that end at its goal as well as on its cadences,
 * so a group whose goal ends no likely phrase falls with them.
 */
export function derivedCadencedGroups(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
  bestBefore: ReadonlySet<string>,
): readonly GroupingHypothesis[] {
  return derivedUnits(cadencedGroupLevel, heard, hypotheses, {
    changes,
    bestBefore,
  });
}

/** What a builder of units has to work from besides the hypotheses: what changed since it last ran, and the units on the best path at the event before. */
type Since = Readonly<{ changes: Changes; bestBefore: ReadonlySet<string> }>;

/**
 * The units of the level the cadences give. A unit's fit depends on every cadence inside it and where it may begin on the units before,
 * so the units to each goal are worked out again together, for every goal with a cadence, or for a cadenced group a phrase, still listed.
 * Once every cadence at a goal has settled, so have the units to it, and they stay as they are.
 * Units of either level begin where phrases may begin, so that a boundary of a cadenced group is always a boundary of a phrase.
 */
function derivedUnits(
  level: GroupingLevel,
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  { changes, bestBefore }: Since,
): readonly GroupingHypothesis[] {
  const isInput = (each: Hypothesis): each is Hypothesis =>
    each.kind === "Cadence" ||
    isClosedUnitOf(phraseLevel, each) ||
    isClosedUnitOf(level, each);
  if (
    changedVersions(changes, hypotheses, isInput).length === 0 &&
    !hasMeasureTurnedAfterCadence(heard, hypotheses) &&
    hypotheses.has(underWayId(level, 0)) &&
    !isFollowedByNothing(level, hypotheses, bestBefore)
  )
    return [];
  // A cadence on a chord offered behind another is named, but no unit ends with it, so that the units preferred never turn on such a chord (see `chordsBehind.ts`),
  // apart from a tonic triad heard before its seventh at the goal (see `isCadenceOnChordBehind`).
  const cadences = everyOfKind(hypotheses, "Cadence").filter(
    (each) =>
      isLive(each) &&
      each.cadence !== "Evaded" &&
      !isCadenceOnChordBehind(hypotheses, each),
  );
  const phraseGoals = groupedByGoal(cadences);
  const afterEnds = new Set(phraseStarts(heard, phraseGoals));
  const overlaps = overlapStarts(heard, phraseGoals);
  const starts = [...new Set([...afterEnds, ...overlaps.keys()])].sort(
    (one, other) => one - other,
  );
  const closing = cadences.filter(level.isClosing);
  const goals = groupedByGoal(closing);
  const groundsAt = groundsFinder(level, hypotheses);
  const changedGoals = goalsOfChangedPhrases(level, hypotheses, changes);
  const isWorked = (ending: readonly CadenceHypothesis[]) =>
    ending.some((each) => isListed(hypotheses, each.id)) ||
    changedGoals.has(ending[0]?.goalStart ?? -1);
  const goalsInside = closing.filter(
    (each) => !isDominantGoingStraightOn(heard, each),
  );
  const inner = innerCadencesFinder(goalsInside);
  const found = new Map<string, GroupingHypothesis>();
  // A unit is under way from the start of the passage, and from where each unit ends that is on the best path at the event before or not unlikely.
  const isFollowed = (each: GroupingHypothesis) =>
    bestBefore.has(each.id) || hypotheses.get(each.id)?.status !== "Unlikely";
  const followed = new Map(
    endsFollowedBeyond(heard, hypotheses, bestBefore, {
      level,
      starts,
      goals,
      isWorked,
    }),
  );
  const worked = [...goals]
    .map(([goalStart, ending], goalIndex) => ({
      ending,
      goalIndex,
      goalStart,
      grounds: isWorked(ending) ? groundsAt(goalStart, ending) : undefined,
    }))
    .flatMap(({ grounds, ...rest }) =>
      grounds === undefined ? [] : [{ ...rest, grounds }],
    );
  starts.forEach((start, startIndex) => {
    const enteredAt = overlaps.get(start);
    const beginnings = [
      ...(afterEnds.has(start) ? [{ start }] : []),
      ...(enteredAt === undefined ? [] : [{ start, enteredAt }]),
    ];
    for (const { goalStart, ending, goalIndex, grounds } of worked) {
      if (goalStart <= start || !isLongEnoughForPhrase(heard, start, goalStart))
        continue;
      for (const beginning of beginnings) {
        if ((beginning.enteredAt ?? start) >= goalStart) continue;
        const hypothesis = phraseOf(heard, level, beginning, {
          cadences: ending,
          grounds,
          inner,
        });
        found.set(hypothesis.id, hypothesis);
        const rank = startIndex * goals.size + goalIndex;
        if (hypothesis.end !== undefined && isFollowed(hypothesis))
          followed.set(
            hypothesis.end,
            Math.min(rank, followed.get(hypothesis.end) ?? rank),
          );
      }
    }
  });
  if (level.kind === "CadencedGroup")
    for (const section of postcadentialUnits(
      heard,
      hypotheses,
      cadences,
      goals,
    )) {
      found.set(section.id, section);
      const rank = starts.length * goals.size;
      if (section.end !== undefined && isFollowed(section))
        followed.set(
          section.end,
          Math.min(rank, followed.get(section.end) ?? rank),
        );
    }
  const endsToFollow = [...followed]
    .sort(([, one], [, other]) => one - other)
    .map(([end]) => end);
  for (const start of [0, ...endsToFollow]) {
    if (start > lastEventHeard(heard)) continue;
    const isUnitTo = (goal: number) => {
      const id = phraseId(level, { start }, goal);
      const unit = found.get(id) ?? hypotheses.get(id);
      return unit !== undefined && isLive(unit);
    };
    const hypothesis = phraseUnderWay(heard, level, start, {
      cadences: goalsInside,
      isUnitTo,
    });
    found.set(hypothesis.id, hypothesis);
  }
  return withLost(
    hypotheses,
    found,
    (each): each is GroupingHypothesis =>
      each.kind === level.kind &&
      (each.pattern === level.closed ||
        each.pattern === level.underWay ||
        isPostcadential(each.pattern)),
  );
}

/**
 * For each goal, the hypotheses besides its cadences that a unit of the level ending there rests on, or undefined where a unit cannot end there.
 * A phrase rests on its cadences alone. A cadenced group rests also on the live phrases ending at its goal, and ends only where one does.
 */
function groundsFinder(
  level: GroupingLevel,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (
  goalStart: number,
  ending: readonly CadenceHypothesis[],
) => readonly string[] | undefined {
  if (level.kind === "Phrase") return () => [];
  return (goalStart, ending) => {
    const ids = new Set(
      ending.flatMap((cadence) =>
        dependentsOf(hypotheses, cadence.id).filter((id) => {
          const each = hypotheses.get(id);
          return (
            isClosedUnitOf(phraseLevel, each) &&
            isLive(each) &&
            each.goal === goalStart
          );
        }),
      ),
    );
    return ids.size === 0 ? undefined : [...ids].sort();
  };
}

/** For a cadenced group, the goals of the phrases that changed, since the groups to those goals rest on them. */
function goalsOfChangedPhrases(
  level: GroupingLevel,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
): ReadonlySet<number> {
  if (level.kind === "Phrase") return new Set();
  return new Set(
    changedVersions(changes, hypotheses, (each): each is GroupingHypothesis =>
      isClosedUnitOf(phraseLevel, each),
    ).flatMap((each) => (each.kind === "Phrase" ? [each.goal] : [])),
  );
}

/** How many measures the phrase spans, counting the measure its goal begins in. */
export function measuresOf(heard: Heard, phrase: PhraseHypothesis): number {
  return measuresBetween(heard, phrase.start, phrase.goal);
}

/**
 * Whether the latest event is the first a whole measure after a cadence's goal begins or ends,
 * which is when the measure from there can be compared with a phrase's opening.
 */
function hasMeasureTurnedAfterCadence(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): boolean {
  const latest = heard.events[heard.eventIndex];
  const before = heard.events[heard.eventIndex - 1];
  if (latest === undefined) return false;
  return ofKinds(hypotheses, ["Cadence"]).some((each) =>
    (each.kind === "Cadence" ? [each.goalStart, each.goalEnd] : []).some(
      (index) => {
        const event = index === undefined ? undefined : heard.events[index];
        if (event === undefined) return false;
        const whole = event.onset + event.measureLength;
        return latest.onset >= whole && (before?.onset ?? -1) < whole;
      },
    ),
  );
}

/** Whether phrases are near enough in length, as the analysis assumes, to be heard in a pair or group together. */
export function areComparableInLength(
  heard: Heard,
  phrases: readonly PhraseHypothesis[],
): boolean {
  const lengths = phrases.map((each) => measuresOf(heard, each));
  return (
    Math.max(...lengths) <=
    assumptions.longestPhraseRatioInAGroup * Math.min(...lengths)
  );
}

/** The cadences by the event their goal chord begins at. */
function groupedByGoal(cadences: readonly CadenceHypothesis[]): Goals {
  const groups = new Map<number, CadenceHypothesis[]>();
  for (const each of cadences)
    groups.set(each.goalStart, [...(groups.get(each.goalStart) ?? []), each]);
  return groups;
}

/** Where a unit begins, and, for one beginning on the goal chord of the unit before, where that chord ends. */
type Beginning = Readonly<{ start: number; enteredAt?: number }>;

/** What a unit to a goal is worked out from: the cadences at its goal, what else it rests on, and how to find the cadences inside it. */
type Ending = Readonly<{
  cadences: readonly CadenceHypothesis[];
  grounds: readonly string[];
  inner: (after: number, before: number) => readonly CadenceHypothesis[];
}>;

/** The unit from its beginning to the goal of the cadences, as kept from the event before where nothing it is worked out from has changed. */
function phraseOf(
  heard: Heard,
  level: GroupingLevel,
  beginning: Beginning,
  ending: Ending,
): GroupingHypothesis {
  const { goalStart } = ending.cadences[0] as CadenceHypothesis;
  const within = ending.inner(beginning.start, goalStart);
  const kept = phraseKeptOr(
    heard,
    phraseId(level, beginning, goalStart),
    ending.cadences,
    within,
    () => phraseWorkedOut(heard, level, beginning, { ...ending, within }),
  );
  const restsOn = [
    ...ending.cadences.map((each) => each.id),
    ...ending.grounds,
  ];
  return equals(kept.restsOn, restsOn) ? kept : { ...kept, restsOn };
}

/**
 * The unit from the event to the goal of the cadences, given the cadences that end inside it,
 * and whether it is final: whether nothing heard later can change it while those cadences stay as they are.
 */
function phraseWorkedOut(
  heard: Heard,
  level: GroupingLevel,
  { start, enteredAt }: Beginning,
  {
    cadences,
    grounds,
    within,
  }: Ending & Readonly<{ within: readonly CadenceHypothesis[] }>,
): Readonly<{ phrase: GroupingHypothesis; isFinal: boolean }> {
  const { goalStart } = cadences[0] as CadenceHypothesis;
  const { conditions } = level;
  const isOpen = cadences.some((each) => each.goalEnd === undefined);
  const end = isOpen
    ? undefined
    : Math.max(...cadences.map((each) => each.goalEnd ?? 0));
  const own = typicalityCost(heard, start, goalStart);
  const goalOnset = heard.events[goalStart]?.onset ?? heard.time;
  // The next unit may begin on the goal chord or while it still sounds, so the opening is looked for from the goal to where its chord ends.
  const isBegunAgainAfter = ({ goalStart: from, goalEnd }: CadenceHypothesis) =>
    goalEnd !== undefined &&
    Array.from({ length: goalEnd - from + 1 }, (_, index) => from + index).some(
      (event) => isOpeningReturnedAt(heard, start, event, goalOnset),
    );
  const inside = [
    ...new Set(
      within
        .filter(
          (each) =>
            typicalityCost(heard, start, each.goalStart) <= own &&
            !isWayStation(each, cadences, isBegunAgainAfter),
        )
        .flatMap((each) => each.goalEnd ?? []),
    ),
  ];
  const isReturnedInside = inside.some((each) =>
    isOpeningReturnedAt(heard, start, each, goalOnset),
  );
  const isReturnedAtGoal =
    !isOverlapAllowedAt(heard, goalStart) &&
    isOpeningReturnedAt(heard, start, goalStart, heard.time);
  const pauses = end === undefined ? undefined : pausesBefore(heard, end);
  const goal = heard.events[goalStart];
  const isFinal =
    goal !== undefined &&
    goal.onset + goal.measureLength <= heard.time &&
    (end === undefined || pauses !== undefined);
  const structural =
    conditions.structuralGoal === undefined
      ? []
      : [
          {
            condition: conditions.structuralGoal,
            isMet: cadences.some(isStructuralCadence),
            noteIds: [],
          },
        ];
  const reasons: readonly Reason[] = [
    { condition: conditions.cadence, isMet: true, noteIds: [] },
    {
      condition: conditions.noCadenceInside,
      isMet: inside.length === 0,
      noteIds: [],
    },
    {
      condition: conditions.noReturnInside,
      isMet: !isReturnedInside,
      noteIds: [],
    },
    {
      condition: conditions.noReturnAtGoal,
      isMet: !isReturnedAtGoal,
      noteIds: [],
    },
    {
      condition: conditions.pause,
      isMet: pauses === true,
      ...(pauses === undefined ? { isPending: true } : {}),
      noteIds: [],
    },
    ...structural,
  ];
  const hypothesis: GroupingHypothesis = {
    kind: level.kind,
    id: phraseId(level, { start, enteredAt }, goalStart),
    layer: "Phrase",
    label: level.label,
    claim: cadences.length === 1 ? level.claims.one : level.claims.several,
    pattern: level.closed,
    start,
    end,
    status: isOpen ? "Open" : "Ended",
    // A partly met definition is scored by the share of its conditions met, a choice of the analysis, not from a source.
    fit: reasons.filter((each) => each.isMet).length / reasons.length,
    restsOn: [...cadences.map((each) => each.id), ...grounds],
    reasons,
    cadenceIds: cadences.map((each) => each.id),
    goal: goalStart,
    ...(enteredAt === undefined ? {} : { enteredAt }),
  };
  return { phrase: hypothesis, isFinal };
}

function phraseId(
  level: GroupingLevel,
  { start, enteredAt }: Beginning,
  goalStart: number,
): string {
  return enteredAt === undefined
    ? `${level.idPrefix}:${start}:${goalStart}`
    : `${level.idPrefix}:${start}:${goalStart}:entered:${enteredAt}`;
}

/**
 * The unit under way from the event: begun there, with no cadence yet. Once the music goes on past the goal of a cadence that would close
 * a unit of typical length from where it began, the unit is better heard as closed there, and more so if the music then begins again as the unit did.
 * A conclusive cadence, authentic or plagal (Kostka, Payne & Almén, p. 149), closes it as its tonic arrives; a progressive one only once its goal chord has ended.
 * Where the music stops, no later cadence came for the unit to be heard going on to, so every cadence it went on past closes it where a unit from its start to that cadence is heard, however typical in length:
 * cadences close phrases (Kostka, Payne & Almén, p. 147), and the last note of the music ends one (Temperley, The Cognition of Basic Musical Structures, p. 71).
 * That holds only for a unit of at least four measures, the shorter typical length of a phrase (Burstein & Straus, p. 488).
 * Music after a cadence up to a four-measure phrase may be postcadential, a codetta, which can hold cadential content of its own (Caplin, Cadence, p. 38, and glossary, p. 584),
 * so a shorter unit is not heard as one that should have closed there.
 */
function phraseUnderWay(
  heard: Heard,
  level: GroupingLevel,
  start: number,
  {
    cadences,
    isUnitTo,
  }: Readonly<{
    cadences: readonly CadenceHypothesis[];
    /** Whether a unit of the level from the start to the goal at the event is heard and not ruled out. */
    isUnitTo: (goal: number) => boolean;
  }>,
): GroupingHypothesis {
  const { conditions } = level;
  const isPassedAsTypical = (goal: number) =>
    typicalityCost(heard, start, goal) === 0 ||
    (hasStopped(heard) &&
      isUnitTo(goal) &&
      measuresBetween(heard, start, goal) >= SHORTEST_TYPICAL);
  const passed = cadences.filter(
    (each) =>
      isHeardAsGoal(each) &&
      each.goalStart > start &&
      (each.goalEnd !== undefined || isConclusive(each)) &&
      isLongEnoughForPhrase(heard, start, each.goalStart) &&
      isPassedAsTypical(each.goalStart),
  );
  const isReturned = passed.some(
    (each) =>
      each.goalEnd !== undefined &&
      isOpeningReturnedAt(heard, start, each.goalEnd, heard.time),
  );
  return {
    kind: level.kind,
    id: underWayId(level, start),
    layer: "Phrase",
    label: level.label,
    claim: level.claims.underWay,
    pattern: level.underWay,
    start,
    end: undefined,
    status: "Open",
    // A partly met definition is scored by the share of its conditions met, a choice of the analysis, not from a source.
    fit: (1 + (passed.length === 0 ? 1 : 0) + (isReturned ? 0 : 1)) / 3,
    restsOn: [],
    reasons: [
      { condition: conditions.begun, isMet: true, noteIds: [] },
      {
        condition: conditions.noCadenceYet,
        isMet: passed.length === 0,
        noteIds: [],
      },
      {
        condition: conditions.noReturnInside,
        isMet: !isReturned,
        noteIds: [],
      },
    ],
    cadenceIds: [],
    // A unit under way has no goal yet; its start stands in for one.
    goal: start,
  };
}

/** Whether a unit of the level on the best path at the event before has ended with no unit under way heard from its end yet. */
function isFollowedByNothing(
  level: GroupingLevel,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  bestBefore: ReadonlySet<string>,
): boolean {
  return [...bestBefore].some((id) => {
    const best = hypotheses.get(id);
    return (
      isClosedUnitOf(level, best) &&
      best.end !== undefined &&
      !hypotheses.has(underWayId(level, best.end))
    );
  });
}

function isConclusive(cadence: CadenceHypothesis): boolean {
  return cadence.cadence === "Authentic" || cadence.cadence === "Plagal";
}

function underWayId(level: GroupingLevel, start: number): string {
  return `${level.idPrefix}-begun:${start}`;
}

/**
 * A phrase costs this much for each measure it falls short of or goes beyond four or eight measures,
 * the lengths Burstein & Straus give for each phrase of a period or phrase pair (p. 488). Applying them to every phrase is a choice of the analysis.
 * The size is also a choice, not from the source.
 */
export const PER_MEASURE_FROM_TYPICAL = 1.5;

/** A phrase costs this much for each level its goal falls below the downbeat of its own meter, the strongest moment of any measure (Kostka, Payne & Almén, p. 149). The size is a choice, not from the source. */
const PER_WEAKER_GOAL = 0.5;

/**
 * How far a phrase from one event to its goal at another is from typical: what it costs a path for its length and for the beat its goal falls on.
 * The number is a measure for comparing rival hypotheses, never shown to the user.
 */
export function typicalityCost(
  heard: Heard,
  start: number,
  goalStart: number,
): number {
  if (goalStart > heard.eventIndex)
    return typicalityWorkedOut(heard, start, goalStart);
  const kept = typicalitiesByPassage.get(heard.observations) ?? new Map();
  typicalitiesByPassage.set(heard.observations, kept);
  const key = `${start}:${goalStart}`;
  const known = kept.get(key);
  if (known !== undefined) return known;
  const cost = typicalityWorkedOut(heard, start, goalStart);
  kept.set(key, cost);
  return cost;
}

/** The typicality costs of the phrases of a passage by start and goal, which nothing heard after the goal changes. */
const typicalitiesByPassage = new WeakMap<Observations, Map<string, number>>();

function typicalityWorkedOut(
  heard: Heard,
  start: number,
  goalStart: number,
): number {
  const measures = measuresBetween(heard, start, goalStart);
  const fromTypical = Math.min(
    ...[SHORTEST_TYPICAL, LONGEST_TYPICAL].map((typical) =>
      Math.abs(measures - typical),
    ),
  );
  const goal = heard.events[goalStart];
  const downbeat = goal === undefined ? 0 : metricWeight(0, goal.timeSignature);
  return (
    fromTypical * PER_MEASURE_FROM_TYPICAL +
    (downbeat - (goal?.metricWeight ?? downbeat)) * PER_WEAKER_GOAL
  );
}

/**
 * What a phrase from one event costs for going on past eight measures by the time of another, as a phrase ending there would for its length:
 * a phrase under way that has lasted that long will be at least that long when it ends.
 */
export function overlengthCost(
  heard: Heard,
  start: number,
  event: number,
): number {
  const beyond = measuresBetween(heard, start, event) - LONGEST_TYPICAL;
  return Math.max(0, beyond) * PER_MEASURE_FROM_TYPICAL;
}

/** The longer of the two typical lengths of a phrase of a period or phrase pair, in measures (Burstein & Straus, p. 488). */
const LONGEST_TYPICAL = 8;

/** The shorter of the two typical lengths of a phrase of a period or phrase pair, in measures (Burstein & Straus, p. 488). */
const SHORTEST_TYPICAL = 4;

/**
 * Whether the measure of melody from the event begins as the phrase did, at the same place in the measure.
 * The measure must be heard whole by the given time, so that the answer does not change afterwards.
 */
function isOpeningReturnedAt(
  heard: Heard,
  start: number,
  event: number,
  by: number,
): boolean {
  const first = heard.events[start];
  const returned = heard.events[event];
  if (first === undefined || returned === undefined) return false;
  return (
    returned.onset - returned.measureStart ===
      first.onset - first.measureStart &&
    returned.onset + returned.measureLength <= by &&
    isSameBeginning(openingAt(heard, start), openingAt(heard, event))
  );
}
