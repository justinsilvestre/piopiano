/**
 * Chooses sight-reading exercises from the exercise index of every available piece:
 * today's set, one more exercise, an exercise for one pattern, and the level check.
 * Among equally good choices it picks at random, so the same seed gives the same choice.
 */
import { range } from "#core/basics.ts";
import { sortBy } from "#core/compare.ts";
import { equals } from "#core/equals.ts";
import { findMap, last } from "#core/list.ts";
import * as Random from "#core/random.ts";
import type { Posix, Zone } from "#core/time.ts";
import { toDay, toMonth, toYear } from "#core/time.ts";
import type { Adaptation, Exercise } from "#state/sightReading/exercise.ts";
import type { ExerciseAttempt } from "#state/sightReading/exerciseAttempt.ts";
import type { Entry } from "#state/sightReading/exerciseIndex.ts";
import * as ExerciseIndex from "#state/sightReading/exerciseIndex.ts";
import * as Level from "#state/sightReading/level.ts";
import * as Pattern from "#state/sightReading/pattern.ts";
import * as PatternSet from "#state/sightReading/patternSet.ts";
import * as Standing from "#state/sightReading/standing.ts";
import type { SightReading } from "#state/sightReading.ts";

/**
 * How long a segment that came up in an exercise is kept out of new exercises.
 */
const recentDays = 28;

/**
 * How far back the level check looks for patterns the user has met lately.
 */
const unmetDays = 7;

const levelCheckLength = 3;

/**
 * The fewest segments of the available pieces that must contain a pattern for it to be introduced.
 * With fewer, the user could not meet it in enough exercises to read it well.
 */
const fewestSegmentsInReach = 5;

/**
 * The patterns of the Initial level that nearly every excerpt at that level contains.
 * When choosing exercises they count as read well from the start, as patterns of a lower level do, and are never introduced in a stretch.
 * A stretch may contain them even while they are being worked on, so that a new user still meets the other patterns one at a time.
 */
const startingPatterns = PatternSet.fromIds([
  "key-c-major",
  "time-4-4",
  "half-notes",
  "quarter-notes",
]);

/**
 * What selection needs to know about a piece that exercises can be drawn from.
 */
export type Source = Readonly<{
  pieceId: string;
  composer: string;
  isBuiltIn: boolean;
}>;

/**
 * `pieces` are the pieces exercises can be drawn from, by id; entries of the index whose piece is not among them are left out.
 */
export type Context = Readonly<{
  sightReading: SightReading;
  index: ExerciseIndex.ExerciseIndex;
  pieces: ReadonlyMap<string, Source>;
  exercises: readonly Exercise[];
  attempts: readonly ExerciseAttempt[];
  now: Posix;
  zone: Zone;
}>;

/**
 * The part an exercise plays in a set. `Focus` and `Stretch` name the pattern they are chosen for.
 */
export type Role =
  | { kind: "WarmUp" }
  | { kind: "Focus"; value: string }
  | { kind: "Mixed" }
  | { kind: "Stretch"; value: string }
  | { kind: "Check" };

/**
 * The pattern a focus or stretch slot is chosen for.
 */
export function rolePatternId(role: Role): string | undefined {
  if (role.kind === "Focus" || role.kind === "Stretch") return role.value;
  return undefined;
}

/**
 * A chosen exercise, not yet built: the source and its measures, how it is adapted, the level it was fitted to, its tempo, and the patterns it is expected to contain.
 */
export type Slot = Readonly<{
  role: Role;
  source: Source;
  firstMeasure: number;
  lastMeasure: number;
  adaptations: readonly Adaptation[];
  level: number;
  tempoBpm: number;
  patternIds: readonly string[];
}>;

/**
 * Today's set: a warm-up, focus exercises, mixed exercises, and a stretch, as many as the daily goal.
 * A part that cannot be filled is replaced by a mixed exercise, or left out when nothing fits, so the set may be shorter.
 */
export function dailySet(
  context: Context,
  seed: Random.Seed,
): [readonly Slot[], Random.Seed] {
  const rules = dailyRules(context);
  const picture = pictureOf(
    context,
    rules.optionsAt(context.sightReading.level),
  );
  return choose(rules, dailyWants(context, picture), seed);
}

/**
 * One more mixed exercise, from a piece not used today where possible.
 */
export function extraExercise(
  context: Context,
  seed: Random.Seed,
): [Slot | undefined, Random.Seed] {
  return chooseOne(
    singleRules(context),
    { tries: [], fallsBackToMixed: true },
    seed,
  );
}

/**
 * One mixed exercise that contains the pattern, from a piece not used today where possible.
 */
export function forPattern(
  patternId: string,
  context: Context,
  seed: Random.Seed,
): [Slot | undefined, Random.Seed] {
  return chooseOne(
    singleRules(context),
    {
      tries: [
        {
          level: context.sightReading.level,
          accepts: (_, option) =>
            PatternSet.member(patternId, option.entry.patterns),
          roleFor: () => ({ kind: "Mixed" }),
        },
      ],
      fallsBackToMixed: false,
    },
    seed,
  );
}

/**
 * Three exercises at the full bounds of the level, from segments the user has never seen,
 * each containing a pattern not met in the last week and from different pieces where possible.
 */
export function levelCheck(
  context: Context,
  seed: Random.Seed,
): [readonly Slot[], Random.Seed] {
  const want = {
    tries: [
      {
        level: context.sightReading.level,
        accepts: () => true,
        roleFor: () => ({ kind: "Check" }),
      },
    ],
    fallsBackToMixed: false,
  } satisfies Want;
  return choose(
    checkRules(context),
    Array.from({ length: levelCheckLength }, () => want),
    seed,
  );
}

/**
 * The patterns the user's level introduces that enough segments of the available pieces contain, in catalog order.
 * Only these are introduced in stretch exercises and must be read well to unlock the level check.
 */
export function patternsInReach(context: Context): string[] {
  const options = optionsByLevel(
    context,
    () => false,
  )(context.sightReading.level);
  return Level.patternIds(context.sightReading.level).filter(
    (id) =>
      segmentCount(
        options.filter((option) =>
          PatternSet.member(id, option.entry.patterns),
        ),
      ) >= fewestSegmentsInReach,
  );
}

/**
 * How many distinct segments the options come from, counting the ways of fitting one segment once.
 * The index lists the ways of fitting one segment next to each other, so a segment is counted where it differs from the option before it.
 * This is much faster than collecting the distinct segments.
 */
function segmentCount(options: readonly Option[]): number {
  let count = Math.min(1, options.length);
  for (let position = 1; position < options.length; position++)
    count += boolToInt(
      !isSameSegment(
        options[position - 1] as Option,
        options[position] as Option,
      ),
    );
  return count;
}

function isSameSegment(first: Option, second: Option): boolean {
  return (
    first.entry.pieceId === second.entry.pieceId &&
    first.entry.firstMeasure === second.entry.firstMeasure &&
    first.entry.lastMeasure === second.entry.lastMeasure
  );
}

/**
 * How many counted exercises are left to reach today's goal.
 */
export function remainingToday(context: Context): number {
  return Math.max(
    0,
    context.sightReading.dailyGoal -
      Standing.doneToday(context.zone, context.now, context.attempts).length,
  );
}

// CHOOSING

type Option = Readonly<{
  source: Source;
  entry: Entry;
}>;

/**
 * One way of filling a slot: the level to fit sources to, which fitted options it takes given the slots chosen so far, and the role it gives.
 */
type Try = Readonly<{
  level: number;
  accepts: (chosen: readonly Slot[], option: Option) => boolean;
  roleFor: (option: Option) => Role;
}>;

/**
 * The tries for one slot, in order of preference.
 */
type Want = Readonly<{
  tries: readonly Try[];
  fallsBackToMixed: boolean;
}>;

/**
 * `allows` is what every slot must keep to given those chosen before it, and `rank` orders the allowed options, lowest best.
 */
type Rules = Readonly<{
  context: Context;
  optionsAt: (level: number) => readonly Option[];
  allows: (chosen: readonly Slot[], option: Option) => boolean;
  rank: (chosen: readonly Slot[], option: Option) => number;
}>;

function choose(
  rules: Rules,
  wants: readonly Want[],
  seed: Random.Seed,
): [readonly Slot[], Random.Seed] {
  let state: [readonly Slot[], Random.Seed] = [[], seed];
  for (const want of wants) state = fillWant(rules, want, state);
  return state;
}

function chooseOne(
  rules: Rules,
  want: Want,
  seed: Random.Seed,
): [Slot | undefined, Random.Seed] {
  const [chosen, nextSeed] = fillWant(rules, want, [[], seed]);
  return [chosen[0], nextSeed];
}

function fillWant(
  rules: Rules,
  want: Want,
  [chosen, seed]: readonly [readonly Slot[], Random.Seed],
): [readonly Slot[], Random.Seed] {
  const tries = want.fallsBackToMixed
    ? [...want.tries, mixedTry(rules.context)]
    : want.tries;
  const found = findMap((each) => bestFor(rules, chosen, each), tries);
  if (found === undefined) return [chosen, seed];
  const [chosenTry, [first, others]] = found;
  const [option, nextSeed] = Random.step(Random.uniform(first, others), seed);
  return [[...chosen, toSlot(rules.context, chosenTry, option)], nextSeed];
}

/**
 * The best-ranked options a try allows, if it allows any.
 */
function bestFor(
  rules: Rules,
  chosen: readonly Slot[],
  attempt: Try,
): readonly [Try, readonly [Option, Option[]]] | undefined {
  const ranked: (readonly [number, Option])[] = [];
  let lowest = Number.POSITIVE_INFINITY;
  for (const option of rules.optionsAt(attempt.level)) {
    if (!attempt.accepts(chosen, option) || !rules.allows(chosen, option))
      continue;
    const rank = rules.rank(chosen, option) + alternativeRank(option);
    ranked.push([rank, option]);
    if (rank < lowest) lowest = rank;
  }
  const best = ranked
    .filter(([each]) => each === lowest)
    .map(([, option]) => option);
  const [first, ...others] = best;
  return first === undefined ? undefined : [attempt, [first, others]];
}

/**
 * Ranks a further way of fitting an excerpt, such as one transposed into another key, below every preferred way,
 * so that it is chosen only when no excerpt as it is preferred would do.
 */
function alternativeRank(option: Option): number {
  return option.entry.isAlternative ? 100 : 0;
}

function mixedTry(context: Context): Try {
  return {
    level: context.sightReading.level,
    accepts: () => true,
    roleFor: () => ({ kind: "Mixed" }),
  };
}

function toSlot(context: Context, attempt: Try, option: Option): Slot {
  return {
    role: attempt.roleFor(option),
    source: option.source,
    firstMeasure: option.entry.firstMeasure,
    lastMeasure: option.entry.lastMeasure,
    adaptations: option.entry.adaptations,
    level: attempt.level,
    tempoBpm: tempoFor(
      context.sightReading,
      attempt.level,
      option.entry.tempoBpm,
    ),
    patternIds: PatternSet.toIds(option.entry.patterns),
  };
}

function tempoFor(
  sightReading: SightReading,
  level: number,
  written: number,
): number {
  if (sightReading.tempoPreference === "AsWritten") return written;
  return Level.tempoFor(level, written);
}

// RULES

/**
 * A daily set keeps segments distinct and never takes two slots in a row from one piece.
 * It prefers the user's own pieces until two slots come from them, and then a composer other than the previous slot's.
 */
function dailyRules(context: Context): Rules {
  const optionsAt = optionsByLevel(context, isRecent(context));
  const ownWanted = Math.min(
    2,
    optionsAt(context.sightReading.level).filter(
      (option) => !option.source.isBuiltIn,
    ).length,
  );
  const previousPiece = (chosen: readonly Slot[]) =>
    last(chosen)?.source.pieceId ?? "";
  const previousComposer = (chosen: readonly Slot[]) =>
    last(chosen)?.source.composer;
  const ownCount = (chosen: readonly Slot[]) =>
    chosen.filter((slot) => !slot.source.isBuiltIn).length;
  return {
    context,
    optionsAt,
    allows: (chosen, option) =>
      isNewSegment(chosen, option) &&
      previousPiece(chosen) !== option.source.pieceId,
    rank: (chosen, option) => {
      const prefersOwn = ownCount(chosen) < ownWanted;
      const composer = previousComposer(chosen);
      const isPreviousComposer =
        composer !== undefined && option.source.composer === composer;
      return (
        2 * boolToInt(option.source.isBuiltIn && prefersOwn) +
        boolToInt(isPreviousComposer)
      );
    },
  };
}

/**
 * A level check takes only segments never seen before, preferring ones with a pattern not met lately, and then pieces not yet in the check.
 */
function checkRules(context: Context): Rules {
  const metLately = PatternSet.fromIds(
    context.attempts
      .filter((attempt) => isWithinDays(unmetDays, context, attempt.startedAt))
      .flatMap((attempt) =>
        attempt.patternResults.map((result) => result.patternId),
      ),
  );
  return {
    context,
    optionsAt: optionsByLevel(context, () => true),
    allows: isNewSegment,
    rank: (chosen, option) =>
      2 * boolToInt(PatternSet.isSubsetOf(option.entry.patterns, metLately)) +
      boolToInt(
        chosen.some((slot) => slot.source.pieceId === option.source.pieceId),
      ),
  };
}

/**
 * A single exercise prefers a piece not used today.
 */
function singleRules(context: Context): Rules {
  const usedToday = new Set(
    context.exercises
      .filter((exercise) => isSameDay(context, exercise.createdAt, context.now))
      .map((exercise) => exercise.pieceId),
  );
  return {
    context,
    optionsAt: optionsByLevel(context, isRecent(context)),
    allows: () => true,
    rank: (_, option) => boolToInt(usedToday.has(option.source.pieceId)),
  };
}

function isNewSegment(chosen: readonly Slot[], option: Option): boolean {
  return chosen.every(
    (slot) =>
      slot.source.pieceId !== option.source.pieceId ||
      !overlaps(
        [slot.firstMeasure, slot.lastMeasure],
        [option.entry.firstMeasure, option.entry.lastMeasure],
      ),
  );
}

/**
 * Whether two ranges of measures, ends included, share a measure.
 */
function overlaps(
  [firstA, lastA]: readonly [number, number],
  [firstB, lastB]: readonly [number, number],
): boolean {
  return firstA <= lastB && firstB <= lastA;
}

/**
 * The index entries of the available pieces at the levels next to and at the user's, leaving out the segments of the past exercises that `isExcluding` selects.
 * Because a segment used in the last four weeks is left out whatever its adaptations, so is a transposition of a segment used yesterday.
 * A segment of the same piece that shares a measure with a past exercise is left out as well.
 */
function optionsByLevel(
  context: Context,
  isExcluding: (exercise: Exercise) => boolean,
): (level: number) => readonly Option[] {
  const excluded = segmentsByPiece(context.exercises.filter(isExcluding));
  const available = new Map(
    [...context.pieces].filter(
      ([, source]) =>
        context.sightReading.sources === "OwnAndBuiltIn" || !source.isBuiltIn,
    ),
  );
  const optionOf = (entry: Entry): Option | undefined => {
    if (isExcluded(excluded, entry)) return undefined;
    const source = available.get(entry.pieceId);
    return source === undefined ? undefined : { source, entry };
  };
  const level = context.sightReading.level;
  const byLevel = new Map<number, Option[]>();
  for (const each of range(level - 1, level + 1)) {
    const options: Option[] = [];
    for (const entry of ExerciseIndex.atLevel(each, context.index)) {
      const option = optionOf(entry);
      if (option !== undefined) options.push(option);
    }
    byLevel.set(each, options);
  }
  return (wanted) => byLevel.get(wanted) ?? [];
}

/**
 * The first and last measures of the exercises, by piece id.
 */
function segmentsByPiece(
  exercises: readonly Exercise[],
): ReadonlyMap<string, readonly (readonly [number, number])[]> {
  const segments = new Map<string, (readonly [number, number])[]>();
  for (const exercise of exercises) {
    const segment = [exercise.firstMeasure, exercise.lastMeasure] as const;
    const known = segments.get(exercise.pieceId);
    if (known === undefined) segments.set(exercise.pieceId, [segment]);
    else known.unshift(segment);
  }
  return segments;
}

function isExcluded(
  excluded: ReadonlyMap<string, readonly (readonly [number, number])[]>,
  entry: Entry,
): boolean {
  const segments = excluded.get(entry.pieceId);
  if (segments === undefined) return false;
  return segments.some((segment) =>
    overlaps([entry.firstMeasure, entry.lastMeasure], segment),
  );
}

function isRecent(context: Context): (exercise: Exercise) => boolean {
  return (exercise) => isWithinDays(recentDays, context, exercise.createdAt);
}

function isWithinDays(days: number, context: Context, time: Posix): boolean {
  return context.now - time < days * 24 * 60 * 60 * 1000;
}

function isSameDay(context: Context, first: Posix, second: Posix): boolean {
  return equals(dayOf(context.zone, first), dayOf(context.zone, second));
}

function dayOf(zone: Zone, time: Posix) {
  return [toYear(zone, time), toMonth(zone, time), toDay(zone, time)] as const;
}

// TODAY'S SET

/**
 * The slots of a daily set, in order: three give a warm-up, a focus, and a stretch; more add a second focus and then mixed slots.
 */
function dailyWants(context: Context, picture: Picture): Want[] {
  const goal = context.sightReading.dailyGoal;
  if (goal <= 3)
    return [
      warmUp(context, picture),
      firstFocus(context, picture),
      stretch(context, picture),
    ].slice(0, Math.max(0, goal));
  return [
    warmUp(context, picture),
    firstFocus(context, picture),
    secondFocus(context, picture),
    ...Array.from({ length: goal - 4 }, () => mixed(context, picture)),
    stretch(context, picture),
  ];
}

/**
 * What the user's standings say for choosing today's set.
 * `workedOn` are the level's patterns being worked on, `next` the pattern to introduce, `secure` the patterns that count as read well, `met` those read well or being worked on,
 * and `familiar` the patterns a stretch may contain besides the one it introduces.
 * A pattern of a level below the user's counts as read well unless it is being worked on, so that a user who starts above the Initial level can still warm up.
 */
type Picture = Readonly<{
  workedOn: readonly string[];
  next: string | undefined;
  isAnyComingUp: boolean;
  secure: PatternSet.PatternSet;
  familiar: PatternSet.PatternSet;
  met: PatternSet.PatternSet;
}>;

/**
 * Works out the picture from the options a stretch could take today.
 * Of the patterns still to introduce, the next is the one the most segments among the options would introduce on its own, the first in catalog order on a tie.
 */
function pictureOf(context: Context, options: readonly Option[]): Picture {
  const level = context.sightReading.level;
  const levelIds = Level.patternIds(level);
  const toIntroduce = patternsInReach(context).filter(
    (id) => !PatternSet.member(id, startingPatterns),
  );
  const standings = new Map(
    Standing.standings(
      range(Level.first, level).flatMap((each) => Level.patternIds(each)),
      context.exercises,
      context.attempts,
    ),
  );
  const standingOf = (id: string) => standings.get(id);
  const introducedAt = (pattern: Pattern.Pattern) =>
    PatternSet.member(pattern.id, startingPatterns)
      ? Level.first - 1
      : pattern.level;
  const isSecure = (pattern: Pattern.Pattern) =>
    isSecureAt(level, introducedAt(pattern), standingOf(pattern.id));
  const secure = PatternSet.fromIds(
    Pattern.catalog.filter(isSecure).map((pattern) => pattern.id),
  );
  const familiar = PatternSet.union(secure, startingPatterns);
  const stretchCount = (id: string) =>
    standingOf(id) === "ComingUp"
      ? segmentCount(options.filter(isStretchFor(familiar, id)))
      : 0;
  const byStretchCount = sortBy(
    ([key]) => key,
    toIntroduce.map(
      (id, position) => [[-stretchCount(id), position], id] as const,
    ),
  ).map(([, id]) => id);
  return {
    workedOn: levelIds.filter((id) => standingOf(id) === "BeingWorkedOn"),
    next: Standing.nextToIntroduce(
      byStretchCount,
      context.exercises,
      context.attempts,
    ),
    isAnyComingUp: toIntroduce.some((id) => standingOf(id) === "ComingUp"),
    secure,
    familiar,
    met: PatternSet.fromIds(
      Pattern.catalog
        .filter(
          (pattern) =>
            isSecure(pattern) || standingOf(pattern.id) === "BeingWorkedOn",
        )
        .map((pattern) => pattern.id),
    ),
  };
}

function isSecureAt(
  level: number,
  patternLevel: number | undefined,
  patternStanding: Standing.Standing | undefined,
): boolean {
  if (patternLevel === undefined) return false;
  return (
    (patternLevel < level && patternStanding !== "BeingWorkedOn") ||
    (patternLevel === level && patternStanding === "ReadWell")
  );
}

/**
 * A warm-up holds only patterns read well, at the bounds of the level below where there is one.
 */
function warmUp(context: Context, picture: Picture): Want {
  const level = context.sightReading.level;
  const allSecure = (_: readonly Slot[], option: Option) =>
    PatternSet.isSubsetOf(option.entry.patterns, picture.secure);
  return {
    tries: [level - 1, level]
      .filter((each) => each >= Level.first)
      .map((each) => ({
        level: each,
        accepts: allSecure,
        roleFor: () => ({ kind: "WarmUp" }),
      })),
    fallsBackToMixed: true,
  };
}

/**
 * A mixed slot prefers patterns the user has already met, leaving patterns still to come for the stretch.
 */
function mixed(context: Context, picture: Picture): Want {
  return {
    tries: [
      {
        level: context.sightReading.level,
        accepts: (_, option) =>
          PatternSet.isSubsetOf(option.entry.patterns, picture.met),
        roleFor: () => ({ kind: "Mixed" }),
      },
    ],
    fallsBackToMixed: true,
  };
}

function firstFocus(context: Context, picture: Picture): Want {
  const [first] = picture.workedOn;
  if (first === undefined) return { tries: [], fallsBackToMixed: true };
  return focusOn(context, first, () => true);
}

/**
 * The second focus takes the other pattern being worked on, or the same one in another piece than the first focus.
 */
function secondFocus(context: Context, picture: Picture): Want {
  const [only, second] = picture.workedOn;
  if (only === undefined) return { tries: [], fallsBackToMixed: true };
  if (second !== undefined) return focusOn(context, second, () => true);
  return focusOn(context, only, (chosen, option) =>
    chosen.every(
      (slot) =>
        !(slot.role.kind === "Focus" && slot.role.value === only) ||
        slot.source.pieceId !== option.source.pieceId,
    ),
  );
}

function focusOn(
  context: Context,
  patternId: string,
  accepts: (chosen: readonly Slot[], option: Option) => boolean,
): Want {
  return {
    tries: [
      {
        level: context.sightReading.level,
        accepts: (chosen, option) =>
          PatternSet.member(patternId, option.entry.patterns) &&
          accepts(chosen, option),
        roleFor: () => ({ kind: "Focus", value: patternId }),
      },
    ],
    fallsBackToMixed: true,
  };
}

/**
 * A stretch introduces the next pattern among patterns read well.
 * When the level has no pattern left to introduce, it previews the next level, or is left out at the top level.
 */
function stretch(context: Context, picture: Picture): Want {
  const level = context.sightReading.level;
  const next = picture.next;
  if (next !== undefined) {
    const isStretch = isStretchFor(picture.familiar, next);
    return {
      tries: [
        {
          level,
          accepts: (_, option) => isStretch(option),
          roleFor: () => ({ kind: "Stretch", value: next }),
        },
      ],
      fallsBackToMixed: true,
    };
  }
  if (picture.isAnyComingUp) return { tries: [], fallsBackToMixed: true };
  return {
    tries: level < Level.last ? [preview(level + 1)] : [],
    fallsBackToMixed: false,
  };
}

/**
 * Whether the option contains the pattern and otherwise only familiar patterns.
 */
function isStretchFor(
  familiar: PatternSet.PatternSet,
  patternId: string,
): (option: Option) => boolean {
  const allowed = PatternSet.union(PatternSet.fromIds([patternId]), familiar);
  return (option) =>
    PatternSet.member(patternId, option.entry.patterns) &&
    PatternSet.isSubsetOf(option.entry.patterns, allowed);
}

function preview(level: number): Try {
  const introduced = PatternSet.fromIds(Level.patternIds(level));
  const newPattern = (option: Option) =>
    PatternSet.toIds(
      PatternSet.intersect(introduced, option.entry.patterns),
    )[0];
  return {
    level,
    accepts: (_, option) => newPattern(option) !== undefined,
    roleFor: (option) => ({ kind: "Stretch", value: newPattern(option) ?? "" }),
  };
}

function boolToInt(flag: boolean): number {
  return flag ? 1 : 0;
}
