/**
 * The state machine behind Practice mode. It waits at a step until every required key of the
 * chosen hands is down at once, or was let go only a moment before the last one was struck,
 * then moves to the next step that requires a key.
 * When one hand is practiced alone, the keys the other hand plays around the current step are neither wrong nor expected.
 * It knows nothing about MIDI devices, sound, or the screen; it reports what happened as an `Event`.
 */
import { sort, sortBy } from "#core/compare.ts";
import * as Dict from "#core/dict.ts";
import * as SetOps from "#core/set.ts";
import type { Posix } from "#core/time.ts";
import type { StepMistakes } from "#state/progress/mistakes.ts";
import type { Hand, Hands } from "#state/score/hand.ts";
import * as HandOps from "#state/score/hand.ts";
import { isKeySoundingAt, ornamentKeysOf } from "#state/score/ornamentKeys.ts";
import * as Step from "#state/score/step.ts";

/**
 * How long, in milliseconds, a key of a step still counts after it is let go, so that keys struck
 * slightly apart still count as played together.
 */
export const chordWindowMillis = 200;

/** How many wrong notes near one hand's keys at a step make the engine offer a hint for that hand. */
const wrongNotesBeforeHint = 2;

export type Engine = State;

/**
 * `ornamentKeys` holds the keys of ornamented notes the cursor has moved past while their ornament may still be going on.
 * They stay neither wrong nor expected until a key outside them is struck.
 */
type State = Readonly<{
  steps: readonly Step.Step[];
  hands: Hands;
  position: number;
  required: ReadonlySet<number>;
  played: ReadonlyMap<number, Press>;
  ornamentKeys: ReadonlySet<number>;
  wrongNear: Readonly<{ right: number; left: number }>;
  correctCount: number;
  wrongCount: number;
  wrongByStep: ReadonlyMap<number, readonly number[]>;
  completed: number;
}>;

/**
 * When a key was struck or let go. Keys without a time, such as taps on the on-screen keyboard,
 * stay counted until the step is complete, so that a chord can be tapped one key at a time.
 */
export type Timing =
  | Readonly<{ kind: "Timed"; value: Posix }>
  | Readonly<{ kind: "Untimed" }>;

/** The state of a key of the current step that has been struck. */
type Press =
  | Readonly<{ kind: "Held" }>
  | Readonly<{ kind: "ReleasedAt"; value: Posix }>
  | Readonly<{ kind: "Tapped" }>;

export type Event =
  | Readonly<{
      kind: "Advanced";
      from: number;
      to: number;
      passed: readonly Step.Step[];
    }>
  | Readonly<{ kind: "ChordInProgress" }>
  | Readonly<{ kind: "WrongNote"; value: number }>
  | Readonly<{ kind: "Finished" } & Summary>
  | Readonly<{ kind: "Ignored" }>;

/** The result of a run. `mistakes` holds the wrong keys played at each step. */
export type Summary = Readonly<{
  accuracy: number;
  wrongCount: number;
  stepsCompleted: number;
  hands: Hands;
  mistakes: readonly StepMistakes[];
}>;

/**
 * The keys of the current step for the hand the user keeps missing, and the keys held down
 * right now that are taken to be played by that hand.
 * With one hand practiced alone, `otherHandHeld` holds the keys held down right now that the other
 * hand is meant to play, which are neither right nor wrong.
 */
export type Hint = Readonly<{
  hand: Hand;
  midis: readonly number[];
  held: readonly number[];
  otherHandHeld: readonly number[];
}>;

export function start(hands: Hands, steps: readonly Step.Step[]): Engine {
  return at(firstRequiringFrom(hands, 0, steps), {
    steps,
    hands,
    position: 0,
    required: new Set(),
    played: new Map(),
    ornamentKeys: new Set(),
    wrongNear: noWrongNotes,
    correctCount: 0,
    wrongCount: 0,
    wrongByStep: new Map(),
    completed: 0,
  });
}

/**
 * Moves to the first step at or after the given position that requires a key.
 * Progress so far is kept.
 */
export function jumpTo(position: number, engine: Engine): Engine {
  return at(firstRequiringFrom(engine.hands, position, engine.steps), {
    ...engine,
    ornamentKeys: new Set(),
  });
}

export function noteOn(
  timing: Timing,
  midi: number,
  engine: Engine,
): readonly [Engine, Event] {
  if (isFinished(engine)) return [engine, { kind: "Ignored" }];
  const state = engine.ornamentKeys.has(midi)
    ? engine
    : { ...engine, ornamentKeys: new Set<number>() };
  if (state.required.has(midi))
    return acceptNote(timing, midi, expireBefore(timing, state));
  if (isKeyOfSoundingNote(midi, state) || isKeyOfOtherHand(midi, state))
    return [state, { kind: "Ignored" }];
  return [countWrongNote(midi, state), { kind: "WrongNote", value: midi }];
}

/**
 * Records that a key was let go. A key struck with a time keeps counting for `chordWindowMillis`
 * after it is let go; a key struck without a time keeps counting until the step is complete.
 */
export function noteOff(timing: Timing, midi: number, engine: Engine): Engine {
  const state = engine;
  return timing.kind === "Timed" && state.played.get(midi)?.kind === "Held"
    ? {
        ...state,
        played: Dict.insert(
          midi,
          { kind: "ReleasedAt", value: timing.value },
          state.played,
        ),
      }
    : state;
}

/**
 * Stops counting the wrong notes played at the current step towards a hint, so that hints go away
 * and come back only after as many wrong notes as before. They still count against the accuracy.
 */
export function forgetWrongNotes(engine: Engine): Engine {
  return { ...engine, wrongNear: noWrongNotes };
}

/** Forgets keys let go too long ago to form a chord with keys struck now. */
export function expire(now: Posix, engine: Engine): Engine {
  return expireBefore({ kind: "Timed", value: now }, engine);
}

function expireBefore(timing: Timing, state: State): State {
  if (timing.kind === "Untimed") return state;
  const played = new Map<number, Press>();
  for (const [midi, struck] of state.played)
    if (isWithinWindow(timing.value, struck)) played.set(midi, struck);
  return { ...state, played };
}

function isWithinWindow(now: Posix, press: Press): boolean {
  return press.kind === "ReleasedAt"
    ? now - press.value <= chordWindowMillis
    : true;
}

function acceptNote(
  timing: Timing,
  midi: number,
  state: State,
): readonly [Engine, Event] {
  const press: Press =
    timing.kind === "Timed" ? { kind: "Held" } : { kind: "Tapped" };
  const accepted = {
    ...state,
    played: Dict.insert(midi, press, state.played),
  };
  return accepted.played.size === accepted.required.size
    ? advance({
        ...accepted,
        correctCount: accepted.correctCount + accepted.required.size,
      })
    : [accepted, { kind: "ChordInProgress" }];
}

function countWrongNote(midi: number, state: State): State {
  const wrongNear = state.wrongNear;
  const hand = handOf(midi, state);
  return {
    ...state,
    wrongCount: state.wrongCount + 1,
    wrongByStep: withWrongKey(midi, state),
    wrongNear:
      hand === "RightHand"
        ? { ...wrongNear, right: wrongNear.right + 1 }
        : hand === "LeftHand"
          ? { ...wrongNear, left: wrongNear.left + 1 }
          : wrongNear,
  };
}

/** Records a wrong key against the step the cursor waits at. */
function withWrongKey(
  midi: number,
  state: State,
): ReadonlyMap<number, readonly number[]> {
  const step = state.steps[state.position];
  if (step === undefined) return state.wrongByStep;
  const earlier = state.wrongByStep.get(step.index) ?? [];
  return Dict.insert(step.index, [...earlier, midi], state.wrongByStep);
}

/**
 * The hand a key is taken to belong to at the current step. A key the step requires belongs to
 * the hand that requires it; a key still sounding from an earlier step, or one the hand not practiced plays,
 * belongs to no hand, since it is neither expected nor wrong; any other key belongs to the hand whose required keys lie nearest
 * in pitch. Wrong notes are counted and held keys are shown by this one rule, so the two never disagree.
 */
function handOf(midi: number, state: State): Hand | undefined {
  if (
    !state.required.has(midi) &&
    (isKeyOfSoundingNote(midi, state) || isKeyOfOtherHand(midi, state))
  )
    return undefined;
  return sortBy(
    (note) => Math.abs(note.midi - midi),
    currentRequiredNotes(state),
  )[0]?.hand;
}

/**
 * Whether a key belongs to a note that is sounding, and so is neither expected nor wrong.
 * That is a note of the chosen hands that began at an earlier step and lasts into the current one,
 * such as a half note held while the other hand goes on.
 * A note marked with an ornament also owns the keys its ornament adds, until it ends, which may be
 * exactly where the current step begins. The keys the ornament adds to a note the current step
 * requires are likewise not wrong.
 */
function isKeyOfSoundingNote(midi: number, state: State): boolean {
  const current = state.steps[state.position];
  if (current === undefined) return false;
  return (
    state.ornamentKeys.has(midi) ||
    currentRequiredNotes(state).some((note) =>
      ornamentKeysOf(note).includes(midi),
    ) ||
    state.steps
      .slice(0, state.position)
      .some((step) =>
        Step.notesFor(state.hands, step).some((note) =>
          isKeySoundingAt(current, midi, [step, note]),
        ),
      )
  );
}

/**
 * Whether, with one hand practiced alone, a key belongs to the other hand, and so is neither expected nor wrong.
 * That is a note the other hand plays at any step from the practiced hand's previous step through the current one,
 * or an earlier note of the other hand that is still sounding at the current step.
 */
function isKeyOfOtherHand(midi: number, state: State): boolean {
  const other = HandOps.other(state.hands);
  const current = state.steps[state.position];
  if (other === undefined || current === undefined) return false;
  const from = previousRequiringPosition(state);
  const isOwnKey = (note: Step.Note) => note.midi === midi;
  return (
    state.steps
      .slice(from, state.position + 1)
      .some((step) => Step.notesFor(other, step).some(isOwnKey)) ||
    state.steps
      .slice(0, from)
      .some((step) =>
        Step.notesFor(other, step).some((note) =>
          isKeySoundingAt(current, midi, [step, note]),
        ),
      )
  );
}

/** The position of the last step before the current one that requires a key of the practiced hands, or 0 when there is none. */
function previousRequiringPosition(state: State): number {
  for (let candidate = state.position - 1; candidate >= 0; candidate--) {
    const step = state.steps[candidate];
    if (step !== undefined && Step.requiredMidis(state.hands, step).length > 0)
      return candidate;
  }
  return 0;
}

function advance(state: State): readonly [Engine, Event] {
  const next = firstRequiringFrom(state.hands, state.position + 1, state.steps);
  const advanced = at(next, {
    ...state,
    completed: state.completed + 1,
    ornamentKeys: SetOps.union(state.ornamentKeys, ornamentKeysSounding(state)),
  });
  if (next >= state.steps.length)
    return [advanced, { kind: "Finished", ...summary(advanced) }];
  return [
    advanced,
    {
      kind: "Advanced",
      from: state.position,
      to: next,
      passed: state.steps.slice(state.position, next),
    },
  ];
}

/** The keys, main and added, of the ornamented notes still sounding at the current step. */
function ornamentKeysSounding(state: State): ReadonlySet<number> {
  const current = state.steps[state.position];
  if (current === undefined) return new Set();
  const keys = state.steps.slice(0, state.position + 1).flatMap((step) =>
    Step.notesFor(state.hands, step)
      .filter((note) => ornamentKeysOf(note).length > 0)
      .filter((note) => isKeySoundingAt(current, note.midi, [step, note]))
      .flatMap((note) => [note.midi, ...ornamentKeysOf(note)]),
  );
  return new Set(keys);
}

function at(position: number, state: State): State {
  const step = state.steps[position];
  return {
    ...state,
    position,
    required: new Set(
      step === undefined ? [] : Step.requiredMidis(state.hands, step),
    ),
    played: new Map(),
    wrongNear: noWrongNotes,
  };
}

const noWrongNotes = { right: 0, left: 0 };

function firstRequiringFrom(
  hands: Hands,
  position: number,
  steps: readonly Step.Step[],
): number {
  for (let candidate = position; ; candidate++) {
    const step = steps[candidate];
    if (step === undefined) return steps.length;
    if (Step.requiredMidis(hands, step).length > 0) return candidate;
  }
}

function requiredFor(hand: Hand, state: State): number[] {
  return currentRequiredNotes(state)
    .filter((note) => note.hand === hand)
    .map((note) => note.midi);
}

function isHandComplete(state: State, hand: Hand): boolean {
  return requiredFor(hand, state).every((midi) => state.played.has(midi));
}

function currentRequiredNotes(state: State): Step.Note[] {
  const step = state.steps[state.position];
  return step === undefined
    ? []
    : Step.notesFor(state.hands, step).filter((note) => !note.tiedFromPrevious);
}

function summary(state: State): Summary {
  return {
    accuracy: accuracyOf(state),
    wrongCount: state.wrongCount,
    stepsCompleted: state.completed,
    hands: state.hands,
    mistakes: mistakes(state),
  };
}

/** The wrong keys played so far at each step, in the order of the steps' indices. */
export function mistakes(engine: Engine): StepMistakes[] {
  return Dict.toList(engine.wrongByStep).map(([step, wrong]) => ({
    step,
    wrong,
    missed: [],
  }));
}

function accuracyOf(state: State): number {
  return state.correctCount + state.wrongCount === 0
    ? 1
    : state.correctCount / (state.correctCount + state.wrongCount);
}

export function isFinished(engine: Engine): boolean {
  return engine.position >= engine.steps.length;
}

export function currentStep(engine: Engine): Step.Step | undefined {
  return engine.steps[engine.position];
}

export function pendingMidis(engine: Engine): number[] {
  return SetOps.toList(
    SetOps.diff(engine.required, new Set(engine.played.keys())),
  );
}

export function playedMidis(engine: Engine): number[] {
  return Dict.keys(engine.played);
}

/**
 * The keys to show the user for each hand that keeps missing the current step, given the keys
 * held down right now. Each held key appears only on the hint of the hand it belongs to, so a chord
 * held correctly by one hand is not shown as wrong for the other.
 * A hand's hint is hidden while that hand's keys all count as played, even if the step is still
 * waiting for the other hand.
 */
export function hints(heldMidis: readonly number[], engine: Engine): Hint[] {
  const state = engine;
  const candidates: readonly (readonly [Hand, number])[] = [
    ["RightHand", state.wrongNear.right],
    ["LeftHand", state.wrongNear.left],
  ];
  return candidates
    .filter(
      ([hand, wrongCount]) =>
        wrongCount >= wrongNotesBeforeHint && !isHandComplete(state, hand),
    )
    .map(([hand]) => hintFor(hand, heldMidis, state));
}

function hintFor(hand: Hand, heldMidis: readonly number[], state: State): Hint {
  return {
    hand,
    midis: sort(requiredFor(hand, state)),
    held: heldMidis.filter((midi) => handOf(midi, state) === hand),
    otherHandHeld: heldMidis.filter((midi) => isHeldForOtherHand(midi, state)),
  };
}

/**
 * Whether a held key is one the hand not practiced is meant to play, rather than one the practiced hand
 * requires or still sounds from an earlier step.
 */
function isHeldForOtherHand(midi: number, state: State): boolean {
  return (
    !state.required.has(midi) &&
    !isKeyOfSoundingNote(midi, state) &&
    isKeyOfOtherHand(midi, state)
  );
}

/** The share of keys struck so far that were right, or `undefined` before the first key. */
export function accuracy(engine: Engine): number | undefined {
  return engine.correctCount + engine.wrongCount === 0
    ? undefined
    : accuracyOf(engine);
}
