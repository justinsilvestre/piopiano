/**
 * Measures how busy and how independent the hands are in an excerpt:
 * the busiest stretch, which an average over the excerpt hides, the quickest note value, and whether the hands take turns or one hand plays two voices.
 */
import { maximum, minimum } from "#core/list.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Note, Step } from "#state/score/step.ts";

/**
 * The most times the given hands strike within any stretch of a half note's length, so that a burst of quick notes counts the same in every meter.
 * Each hand that strikes at a step counts once there, however many notes it strikes. The steps are in time order.
 */
export function busiestHalfNote(
  hands: readonly Hand[],
  steps: readonly Step[],
): number {
  const times = steps.flatMap((step) =>
    Array.from(
      { length: hands.filter((hand) => strikesAt(step, hand)).length },
      () => step.timestamp,
    ),
  );
  return mostWithin(halfNote, times);
}

const halfNote = 0.5;

/**
 * Slides a window of the given length from each time in turn, counting the times that fall within it.
 */
function mostWithin(length: number, times: readonly number[]): number {
  let ahead = 0;
  let within = 0;
  let most = 0;
  for (const start of times) {
    let entering = 0;
    while (
      ahead + entering < times.length &&
      (times[ahead + entering] as number) < start + length - tolerance
    )
      entering++;
    const count = within + entering;
    ahead += entering;
    within = count - 1;
    most = Math.max(most, count);
  }
  return most;
}

/**
 * The shortest written value of the notes a hand strikes, in whole notes, ignoring dots and tuplets, or a whole note when it strikes none.
 * A note with a tremolo is left out, since it is played as many quicker notes and counts as an ornament.
 */
export function shortestValue(hand: Hand, steps: readonly Step[]): number {
  return shortestOf(steps.flatMap((step) => struckBy(hand, step))) ?? 1;
}

/**
 * The shortest written value of some notes, as `shortestValue` finds it, or nothing when no note counts.
 */
export function shortestOf(notes: readonly Note[]): number | undefined {
  return minimum(
    notes.filter((note) => note.tremolo === undefined).map(shortestValueOf),
  );
}

function shortestValueOf(note: Note): number {
  switch (note.value) {
    case "Whole":
      return 1;
    case "Half":
      return 0.5;
    case "Quarter":
      return 0.25;
    case "Eighth":
      return 0.125;
    case "Sixteenth":
      return 0.0625;
    case "ThirtySecond":
      return 0.03125;
    case "OtherValue":
      return note.durationWholeNotes;
  }
}

/**
 * The share of a hand's strikes that fall off the beat while the other hand sounds nothing, from 0 to 1.
 * When most of them do, the hands take turns rather than play together.
 */
export function offBeatAlone(hand: Hand, steps: readonly Step[]): number {
  let tally: AloneTally = { alone: 0, strikes: 0, otherUntil: -1 };
  for (const step of steps) tally = tallyAlone(hand, step, tally);
  return tally.strikes === 0 ? 0 : tally.alone / tally.strikes;
}

type AloneTally = Readonly<{
  alone: number;
  strikes: number;
  otherUntil: number;
}>;

function tallyAlone(hand: Hand, step: Step, tally: AloneTally): AloneTally {
  const otherNotes = notesOf(otherHand(hand), step);
  const isOtherSilent =
    otherNotes.length === 0 && tally.otherUntil <= step.timestamp + tolerance;
  const strikes = boolToInt(strikesAt(step, hand));
  return {
    alone: tally.alone + strikes * boolToInt(isOtherSilent && isOffBeat(step)),
    strikes: tally.strikes + strikes,
    otherUntil: Math.max(tally.otherUntil, endOf(step, otherNotes)),
  };
}

/**
 * Whether a step falls between the beats of its measure.
 */
export function isOffBeat(step: Step): boolean {
  const beats =
    (step.timestamp - step.measureStart) / Math.max(tolerance, step.beatLength);
  return Math.abs(beats - Math.round(beats)) > 1.0e-3;
}

/**
 * How many times a hand strikes while it still holds a note struck earlier, as when one hand plays a held note under moving ones.
 * Notes struck together, as a chord, do not count.
 */
export function movesWhileHolding(hand: Hand, steps: readonly Step[]): number {
  let tally: readonly [number, number] = [0, -1];
  for (const step of steps) tally = tallyHolding(hand, step, tally);
  return tally[0];
}

function tallyHolding(
  hand: Hand,
  step: Step,
  [moves, heldUntil]: readonly [number, number],
): readonly [number, number] {
  const notes = notesOf(hand, step);
  const isHolding =
    heldUntil > step.timestamp + tolerance ||
    notes.some((note) => note.tiedFromPrevious);
  return [
    moves + boolToInt(strikesAt(step, hand) && isHolding),
    Math.max(heldUntil, endOf(step, notes)),
  ];
}

/**
 * When the latest of the notes ends, or before the step when there are none.
 */
function endOf(step: Step, notes: readonly Note[]): number {
  return (
    maximum(notes.map((note) => step.timestamp + note.durationWholeNotes)) ?? -1
  );
}

function strikesAt(step: Step, hand: Hand): boolean {
  return struckBy(hand, step).length > 0;
}

function struckBy(hand: Hand, step: Step): Note[] {
  return step.notes.filter(
    (note) => note.hand === hand && !note.tiedFromPrevious,
  );
}

function notesOf(hand: Hand, step: Step): Note[] {
  return step.notes.filter((note) => note.hand === hand);
}

function otherHand(hand: Hand): Hand {
  return hand === "RightHand" ? "LeftHand" : "RightHand";
}

function boolToInt(flag: boolean): number {
  return flag ? 1 : 0;
}

const tolerance = 1.0e-6;
