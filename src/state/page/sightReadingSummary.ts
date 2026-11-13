/**
 * What the sight-reading home shows, worked out from the recorded exercises and attempts.
 */
import { modBy } from "#core/basics.ts";
import { sortBy } from "#core/compare.ts";
import { filterMap, sum } from "#core/list.ts";
import type { Posix, Zone } from "#core/time.ts";
import * as Calendar from "#state/calendar.ts";
import type { Piece } from "#state/library/piece.ts";
import type { Hand } from "#state/score/hand.ts";
import * as Key from "#state/score/key.ts";
import type { Mode } from "#state/score/keySignature.ts";
import * as Exercise from "#state/sightReading/exercise.ts";
import type { ExerciseAttempt } from "#state/sightReading/exerciseAttempt.ts";
import * as Pattern from "#state/sightReading/pattern.ts";
import * as Standing from "#state/sightReading/standing.ts";
import * as Format from "#state/ui/format.ts";

const calendarWeekCount = 5;

const mostRecentEntries = 20;

/** A day of the history calendar, with how many of the exercises read on it count towards the daily goal. */
export type Day = Readonly<{
  day: Calendar.Day;
  done: number;
}>;

/** The last five weeks, each from Monday to Sunday and the earliest first, ending with the week that contains today. */
export function calendar(
  zone: Zone,
  now: Posix,
  attempts: readonly ExerciseAttempt[],
): readonly (readonly Day[])[] {
  const doneByDay = new Map<string, number>();
  for (const attempt of attempts.filter(Standing.countsForDailyGoal)) {
    const key = dayId(Calendar.dayKey(zone, attempt.startedAt));
    doneByDay.set(key, (doneByDay.get(key) ?? 0) + 1);
  }
  return Calendar.weeks(calendarWeekCount, Calendar.dayKey(zone, now)).map(
    (week) =>
      week.map((day) => ({ day, done: doneByDay.get(dayId(day)) ?? 0 })),
  );
}

function dayId([year, month, day]: Calendar.Day): string {
  return `${year},${month},${day}`;
}

/** What the history calendar shows for a day. */
export type DayMark =
  | "Upcoming"
  | "NoExercises"
  | "SetStarted"
  | "SetCompleted";

/**
 * The mark of a day, given today and the daily goal.
 * A set is completed once the day's exercises reach the daily goal, and started with fewer.
 */
export function dayMark(
  today: Calendar.Day,
  dailyGoal: number,
  { day, done }: Day,
): DayMark {
  if (Calendar.dayNumber(day) > Calendar.dayNumber(today)) return "Upcoming";
  if (done >= Math.max(1, dailyGoal)) return "SetCompleted";
  if (done > 0) return "SetStarted";
  return "NoExercises";
}

export type Scores = Readonly<{
  notes: number;
  timing: number | undefined;
  flow: number;
}>;

/**
 * The mean notes, timing, and flow scores of some attempts, or `undefined` when there are none.
 * The mean timing leaves out attempts without a timing score, and is `undefined` when no attempt has one.
 */
export function meanScores(
  attempts: readonly ExerciseAttempt[],
): Scores | undefined {
  if (attempts.length === 0) return undefined;
  return {
    notes: mean((attempt) => attempt.notes, attempts),
    timing: meanTiming(attempts),
    flow: mean((attempt) => attempt.flow, attempts),
  };
}

function mean(
  score: (attempt: ExerciseAttempt) => number,
  attempts: readonly ExerciseAttempt[],
): number {
  return sum(attempts.map(score)) / attempts.length;
}

function meanTiming(attempts: readonly ExerciseAttempt[]): number | undefined {
  const timings = filterMap((attempt) => attempt.timing, attempts);
  if (timings.length === 0) return undefined;
  return sum(timings) / timings.length;
}

export type Entry = Readonly<{
  exercise: Exercise.Exercise;
  attempt: ExerciseAttempt;
}>;

/** The twenty most recent attempts, most recent first, each with its exercise. Attempts whose exercise is missing are left out. */
export function recentEntries(
  exercises: readonly Exercise.Exercise[],
  attempts: readonly ExerciseAttempt[],
): readonly Entry[] {
  return filterMap(
    (attempt) => {
      const exercise = findExercise(attempt.exerciseId, exercises);
      return exercise === undefined ? undefined : { exercise, attempt };
    },
    sortBy((attempt) => -attempt.startedAt, attempts),
  ).slice(0, mostRecentEntries);
}

function findExercise(
  id: string,
  exercises: readonly Exercise.Exercise[],
): Exercise.Exercise | undefined {
  return exercises.find((exercise) => exercise.id === id);
}

/**
 * Where an exercise comes from, in parts: the piece's title, its composer, and the measures, such as "measures 5–8".
 * Measures are counted from 1.
 * The measures named are those the learner sees, so a written pickup that holds only rests and was left out of the excerpt is not counted.
 * The title of a piece that is no longer in the library is "Deleted piece".
 */
export function sourceParts(
  pieces: readonly Piece[],
  exercise: Exercise.Exercise,
): Readonly<{ title: string; composer: string; measures: string }> {
  const measures = `measures ${exercise.firstMeasure + 1 + Exercise.measuresDropped(exercise)}–${exercise.lastMeasure + 1}`;
  const piece = pieces.find((each) => each.id === exercise.pieceId);
  if (piece === undefined)
    return { title: "Deleted piece", composer: "", measures };
  return { title: piece.title, composer: piece.composer, measures };
}

/** Where an exercise comes from in one line, such as "Clementi, Sonatina, measures 5–8". */
export function sourceText(
  pieces: readonly Piece[],
  exercise: Exercise.Exercise,
): string {
  const { title, composer, measures } = sourceParts(pieces, exercise);
  return [composer, title, measures].filter((part) => part !== "").join(", ");
}

/**
 * An adaptation of an exercise with the given pattern ids in words, such as "transposed from G minor" or "right hand only".
 * A transposition keeps the mode, so the source key is named in the mode of the exercise's key pattern, or as major when it has none.
 */
export function adaptationText(
  patternIds: readonly string[],
  adaptation: Exercise.Adaptation,
): string {
  switch (adaptation.kind) {
    case "Transposed":
      return `transposed from ${Key.name(Key.fromSignature(modeOf(patternIds), sourceFifths(adaptation.semitones, adaptation.targetFifths)))}`;

    case "OneHand":
      return `${handName(adaptation.value)} only`;

    case "OctaveShift":
      return `${handName(adaptation.hand)} moved ${octaveShiftText(adaptation.octaves)}`;

    case "ThinnedChords":
      return "chords thinned to their outer notes";

    case "OrnamentsRemoved":
      return "ornaments removed";

    case "Augmented":
      return "note values doubled";

    case "TopVoiceOnly":
      return "right hand's top line only";
  }
}

function modeOf(patternIds: readonly string[]): Mode {
  const keys = filterMap(Pattern.keyOfPattern, patternIds);
  return keys[0]?.[1] ?? "Major";
}

/** Moving music up by a semitone adds seven sharps to its key signature, counted around the circle of twelve keys. */
function sourceFifths(semitones: number, targetFifths: number): number {
  const wrapped = modBy(12, targetFifths - 7 * semitones);
  return wrapped > 6 ? wrapped - 12 : wrapped;
}

function handName(hand: Hand): string {
  switch (hand) {
    case "RightHand":
      return "right hand";

    case "LeftHand":
      return "left hand";
  }
}

function octaveShiftText(octaves: number): string {
  const direction = octaves > 0 ? "up" : "down";
  if (Math.abs(octaves) === 1) return `${direction} an octave`;
  return `${direction} ${Math.abs(octaves)} octaves`;
}

/** What the chip of one of the level's patterns shows. */
export type Chip =
  | Readonly<{ kind: "ShowsStanding"; value: Standing.Standing }>
  | Readonly<{ kind: "NotAvailableYet" }>;

/**
 * A pattern still coming up is not available yet when too few excerpts of the available pieces contain it for it to be introduced.
 * `isInReach` says whether enough excerpts contain it.
 */
export function chipOf(isInReach: boolean, standing: Standing.Standing): Chip {
  if (standing === "ComingUp" && !isInReach) return { kind: "NotAvailableYet" };
  return { kind: "ShowsStanding", value: standing };
}

/** One sentence on how the user read a pattern, given the shares of its notes played right in their recent exercises with it. */
export function outcomesSentence(shares: readonly number[]): string {
  const [only] = shares;
  if (only === undefined)
    return "You have not met this pattern in an exercise yet.";
  if (shares.length === 1)
    return `In your one exercise with this pattern, you played ${Format.percent(only)} of its notes right.`;
  return `In your last ${shares.length} exercises with this pattern, you played ${Format.percent(sum(shares) / shares.length)} of its notes right on average.`;
}

/** Tells the user that exercises are still being prepared, and how many pieces have yet to be looked through. */
export function preparingSentence(waitingCount: number): string {
  const pieces = waitingCount === 1 ? "1 piece" : `${waitingCount} pieces`;
  return `Still preparing exercises: ${pieces} left to look through.`;
}
