/**
 * The scoring behind Perform mode, where the cursor moves on at a steady tempo whatever the user plays.
 * Each step is due at a time in seconds from the playback origin, the moment the count-in starts.
 * A key struck close enough to a step's due time belongs to that step.
 * When several steps are that close, the key belongs to the nearest one that still awaits that pitch, or else to the nearest one, where it is wrong.
 * A required note of a step that was not struck by the time the step's window closes is missed.
 * A key struck again at a step that already had it is wrong, unless its note is still sounding.
 * When one hand is scored alone, a key the other hand plays near the time it is struck is neither wrong nor expected.
 * Steps are identified by their position in the list given to `start`.
 * It knows nothing about MIDI devices, sound, or the screen.
 */
import { range } from "#core/basics.ts";
import { sortBy } from "#core/compare.ts";
import * as Dict from "#core/dict.ts";
import * as SetOps from "#core/set.ts";
import type { StepMistakes } from "#state/progress/mistakes.ts";
import { withoutMistimedNotes } from "#state/progress/mistimedNotes.ts";
import type { Hand, Hands } from "#state/score/hand.ts";
import * as HandOps from "#state/score/hand.ts";
import {
  isKeySoundingAt,
  ornamentStartKeysOf,
} from "#state/score/ornamentKeys.ts";
import * as Step from "#state/score/step.ts";

/**
 * The hands being scored and two tolerances in seconds.
 * `matchWindow` is how far from its due time a key may be struck and still belong to a step.
 * `timingTolerance` is how far from its due time a correct note may be struck and still count as in time; it should be smaller than `matchWindow`.
 */
export type Config = Readonly<{
  hands: Hands;
  matchWindow: number;
  timingTolerance: number;
}>;

export type Engine = State;

type State = Readonly<{
  config: Config;
  slots: readonly Slot[];
  cursor: number;
  closedCount: number;
  wrongCount: number;
  strayKeys: readonly StrayKey[];
}>;

/** A wrong key struck outside every step's window, with the time in seconds it was struck. */
type StrayKey = Readonly<{ seconds: number; midi: number }>;

/**
 * A step with its due time, the notes it requires, and what was struck within its window.
 * `played` maps each correct key to how many seconds after the due time it was first struck.
 * `provisional` holds the correct keys whose strike came before the due time while a note from an earlier step, such as a trill, could account for it.
 * A later strike of such a key replaces it, so that the step's note is timed by its own strike.
 */
type Slot = Readonly<{
  step: Step.Step;
  due: number;
  required: readonly Step.Note[];
  played: ReadonlyMap<number, number>;
  provisional: ReadonlySet<number>;
  wrong: ReadonlySet<number>;
}>;

/** What a key press amounted to. A wrong key struck outside every step's window has no step. */
export type Event =
  | Readonly<{ kind: "Correct"; step: number; midi: number; inTime: boolean }>
  | Readonly<{ kind: "Wrong"; step: number | undefined; midi: number }>
  | Readonly<{ kind: "Ignored" }>;

/** The required keys of a step that were never struck. */
export type Miss = Readonly<{
  step: number;
  midis: readonly number[];
}>;

/**
 * The keys to mark on a step's note heads. Notes are marked missed only once the step's window has closed.
 * A key struck again after it was played correctly is marked wrong instead of correct.
 */
export type Marks = Readonly<{
  correct: readonly number[];
  wrong: readonly number[];
  missed: readonly number[];
}>;

/**
 * The result of a performance.
 * `notes` is the number of required notes played with the right pitch, divided by the number of required notes plus the number of wrong strikes,
 * so that extra or wrong keys lower it as missed notes do.
 * `timing` is the share of correct notes that were in time,
 * and `flow` the share of steps with required notes at which any key at all was struck.
 * `notes` and `flow` are 1 when there is nothing to count, and `timing` is `undefined` when no note was played with the right pitch.
 * `stepsPlayed` is the number of steps with required notes at which any key was struck.
 * `mistakes` holds the wrong keys and missed notes of each step, a wrong key struck outside every window counting at the step due nearest.
 * A wrong key that is a note of the step before or after, played out of time, is left out, since that note counts as missed.
 */
export type Summary = Readonly<{
  notes: number;
  timing: number | undefined;
  flow: number;
  wrongCount: number;
  stepsPlayed: number;
  hands: Hands;
  perNote: readonly NoteResult[];
  mistakes: readonly StepMistakes[];
}>;

export type NoteResult = Readonly<{
  stepIndex: number;
  midi: number;
  hand: Hand;
  correct: boolean;
  inTime: boolean;
}>;

/** Starts scoring the given steps, each paired with its due time in seconds. */
export function start(
  config: Config,
  timedSteps: readonly (readonly [Step.Step, number])[],
): Engine {
  return {
    config,
    slots: timedSteps.map((timedStep) => slotFor(config.hands, timedStep)),
    cursor: 0,
    closedCount: 0,
    wrongCount: 0,
    strayKeys: [],
  };
}

/**
 * Records a key struck at the given time in seconds.
 * Keys struck before the first step's window opens, during the count-in, are ignored.
 */
export function noteOn(
  seconds: number,
  midi: number,
  engine: Engine,
): readonly [Engine, Event] {
  const state = engine;
  if (isFinished(state) || seconds < openingTime(state))
    return [state, { kind: "Ignored" }];
  const found = slotForStrike([seconds, midi], state);
  return found === undefined
    ? strikeBetweenSteps(seconds, midi, state)
    : strikeAt(found[0], found[1], [seconds, midi], state);
}

/**
 * Records that the cursor has reached the step at the given position,
 * and closes the windows of earlier steps that end by that step's due time.
 * Returns the required keys of the newly closed steps that were never struck.
 * A position past the last step closes every window.
 */
export function passed(
  position: number,
  engine: Engine,
): readonly [Engine, readonly Miss[]] {
  const state = engine;
  const slot = state.slots[position];
  const closedCount =
    slot === undefined
      ? state.slots.length
      : Math.max(state.closedCount, countClosedBy(slot.due, state));
  const misses: Miss[] = [];
  for (const closed of range(state.closedCount, closedCount - 1)) {
    const miss = missAt(state, closed);
    if (miss !== undefined) misses.push(miss);
  }
  return [
    { ...state, cursor: Math.max(state.cursor, position), closedCount },
    misses,
  ];
}

/** Summarizes the performance, counting every note not struck so far as missed. */
export function finish(engine: Engine): Summary {
  const state = engine;
  const perNote = state.slots.flatMap((slot, position) =>
    noteResultsAt(state.config, [position, slot]),
  );
  const correctCount = perNote.filter((result) => result.correct).length;
  const requiring = state.slots.filter(hasRequiredNotes);
  const stepsPlayed = requiring.filter(isStruck).length;
  return {
    notes: share(correctCount, perNote.length + state.wrongCount),
    timing:
      correctCount === 0
        ? undefined
        : share(perNote.filter((result) => result.inTime).length, correctCount),
    flow: share(stepsPlayed, requiring.length),
    wrongCount: state.wrongCount,
    stepsPlayed,
    hands: state.config.hands,
    perNote,
    mistakes: mistakesOf(state),
  };
}

function mistakesOf(state: State): StepMistakes[] {
  const strayByPosition = new Map<number, number[]>();
  for (const stray of state.strayKeys) {
    const position = nearestTo(stray.seconds, requiringSlots(state))?.[0];
    if (position !== undefined)
      strayByPosition.set(position, [
        ...(strayByPosition.get(position) ?? []),
        stray.midi,
      ]);
  }
  return withoutMistimedNotes(
    state.config.hands,
    state.slots.map((slot) => slot.step),
    state.slots.map((slot, position) => ({
      step: slot.step.index,
      wrong: [
        ...SetOps.toList(slot.wrong),
        ...(strayByPosition.get(position) ?? []),
      ],
      missed: missedMidis(slot),
    })),
  );
}

/** The steps with required notes, each with its position. */
function requiringSlots(state: State): (readonly [number, Slot])[] {
  return state.slots
    .map((slot, position) => [position, slot] as const)
    .filter(([, slot]) => hasRequiredNotes(slot));
}

export function marks(position: number, engine: Engine): Marks {
  const state = engine;
  const slot = state.slots[position];
  if (slot === undefined) return { correct: [], wrong: [], missed: [] };
  return {
    correct: Dict.keys(slot.played).filter((midi) => !slot.wrong.has(midi)),
    wrong: SetOps.toList(slot.wrong),
    missed: position < state.closedCount ? missedMidis(slot) : [],
  };
}

export function currentStep(engine: Engine): Step.Step | undefined {
  return engine.slots[engine.cursor]?.step;
}

/** Whether every step's window has closed. */
export function isFinished(engine: Engine): boolean {
  return engine.closedCount >= engine.slots.length;
}

function slotFor(
  hands: Hands,
  [step, due]: readonly [Step.Step, number],
): Slot {
  return {
    step,
    due,
    required: Step.notesFor(hands, step).filter(
      (note) => !note.tiedFromPrevious,
    ),
    played: new Map(),
    provisional: new Set(),
    wrong: new Set(),
  };
}

function hasRequiredNotes(slot: Slot): boolean {
  return slot.required.length > 0;
}

function openingTime(state: State): number {
  const first = state.slots.find(hasRequiredNotes);
  return first === undefined ? 1 / 0 : first.due - state.config.matchWindow;
}

/**
 * The step a key struck at the given time belongs to, among the steps with required notes whose open window holds that time.
 * A step that requires the key and has not yet had it played is preferred, so that a correct note played early for a step is not taken as wrong at the step before.
 * Next comes a step with a note that the key's grace note leads into, so that a grace note played just before its note is not taken as wrong at the step before.
 * Otherwise the step whose due time is nearest is chosen.
 */
function slotForStrike(
  [seconds, midi]: readonly [number, number],
  state: State,
): readonly [number, Slot] | undefined {
  const openSlots = state.slots
    .map((slot, position) => [position, slot] as const)
    .slice(state.closedCount)
    .filter(
      ([, slot]) =>
        hasRequiredNotes(slot) &&
        Math.abs(seconds - slot.due) <= state.config.matchWindow,
    );

  const awaitsKey = ([, slot]: readonly [number, Slot]) =>
    slot.required.some((note) => note.midi === midi) && !slot.played.has(midi);

  const gracesKey = ([, slot]: readonly [number, Slot]) =>
    slot.required.some((note) => note.graceMidis.includes(midi));

  return (
    nearestTo(seconds, openSlots.filter(awaitsKey)) ??
    nearestTo(seconds, openSlots.filter(gracesKey)) ??
    nearestTo(seconds, openSlots)
  );
}

function nearestTo(
  seconds: number,
  slots: readonly (readonly [number, Slot])[],
): readonly [number, Slot] | undefined {
  return sortBy(([, slot]) => Math.abs(seconds - slot.due), slots)[0];
}

function strikeAt(
  position: number,
  slot: Slot,
  [seconds, midi]: readonly [number, number],
  state: State,
): readonly [Engine, Event] {
  if (slot.required.some((note) => note.midi === midi)) {
    if (slot.played.has(midi) && !slot.provisional.has(midi))
      return isRepeatAllowed([position, slot], [seconds, midi], state)
        ? [state, { kind: "Ignored" }]
        : strikeWrong(position, slot, midi, state);
    const isProvisional =
      seconds < slot.due && isSoundingAt(position, midi, state);
    return [
      setSlot(
        position,
        {
          ...slot,
          played: Dict.insert(midi, seconds - slot.due, slot.played),
          provisional: isProvisional
            ? SetOps.insert(midi, slot.provisional)
            : SetOps.remove(midi, slot.provisional),
        },
        state,
      ),
      {
        kind: "Correct",
        step: position,
        midi,
        inTime: Math.abs(seconds - slot.due) <= state.config.timingTolerance,
      },
    ];
  }
  const ornamented = slot.required.find(
    (note) =>
      !slot.played.has(note.midi) && ornamentStartKeysOf(note).includes(midi),
  );
  if (ornamented !== undefined)
    return strikeAt(position, slot, [seconds, ornamented.midi], state);
  if (
    isSoundingAt(position, midi, state) ||
    isOtherHandKey([seconds, midi], state)
  )
    return [state, { kind: "Ignored" }];
  return strikeWrong(position, slot, midi, state);
}

/** Counts a wrong strike at the step at the given position. Every strike counts, even of a key already wrong there. */
function strikeWrong(
  position: number,
  slot: Slot,
  midi: number,
  state: State,
): readonly [Engine, Event] {
  return [
    setSlot(
      position,
      { ...slot, wrong: SetOps.insert(midi, slot.wrong) },
      { ...state, wrongCount: state.wrongCount + 1 },
    ),
    { kind: "Wrong", step: position, midi },
  ];
}

/**
 * Whether a key already played at the step at the given position may be struck again without counting as wrong:
 * when it still sounds there, as a held or ornamented note does, when its note at the step has a tremolo,
 * or when the other hand plays it at about that time.
 */
function isRepeatAllowed(
  [position, slot]: readonly [number, Slot],
  [seconds, midi]: readonly [number, number],
  state: State,
): boolean {
  return (
    isSoundingAt(position, midi, state) ||
    slot.required.some(
      (note) => note.midi === midi && note.tremolo !== undefined,
    ) ||
    isOtherHandKey([seconds, midi], state)
  );
}

/**
 * Whether, with one hand scored alone, a key struck at the given time belongs to the other hand, and so is neither wrong nor expected.
 * That is a note of the other hand at a step due within the match window of the strike,
 * or one that still sounds at the latest step due by then, including one that begins there.
 */
function isOtherHandKey(
  strike: readonly [number, number],
  state: State,
): boolean {
  const other = HandOps.other(state.config.hands);
  return (
    other !== undefined &&
    (isPlayedNear(other, strike, state) ||
      isStillSounding(other, strike, state))
  );
}

/** Whether the given hands play a key at a step due within the match window of the time it is struck. */
function isPlayedNear(
  hands: Hands,
  [seconds, midi]: readonly [number, number],
  state: State,
): boolean {
  return state.slots.some(
    (slot) =>
      Math.abs(seconds - slot.due) <= state.config.matchWindow &&
      Step.notesFor(hands, slot.step).some((note) => note.midi === midi),
  );
}

/** Whether the given hands sound a key at the latest step due by the time it is struck, by a note that begins there or earlier. */
function isStillSounding(
  hands: Hands,
  [seconds, midi]: readonly [number, number],
  state: State,
): boolean {
  const latest = latestDuePosition(seconds, state);
  const current = latest === undefined ? undefined : state.slots[latest];
  if (latest === undefined || current === undefined) return false;
  return state.slots
    .slice(0, latest + 1)
    .some((slot, position) =>
      Step.notesFor(hands, slot.step).some(
        (note) =>
          note.midi === midi &&
          (position === latest ||
            slot.step.performedAt + note.durationWholeNotes >
              current.step.performedAt + 1.0e-6),
      ),
    );
}

/** The position of the latest step due by the given time. */
function latestDuePosition(seconds: number, state: State): number | undefined {
  let latest: number | undefined;
  for (const [position, slot] of state.slots.entries())
    if (slot.due <= seconds) latest = position;
  return latest;
}

function strikeBetweenSteps(
  seconds: number,
  midi: number,
  state: State,
): readonly [Engine, Event] {
  const latest = latestDuePosition(seconds, state);
  if (
    (latest !== undefined && isSoundingAt(latest, midi, state)) ||
    isOtherHandKey([seconds, midi], state)
  )
    return [state, { kind: "Ignored" }];
  return [
    {
      ...state,
      wrongCount: state.wrongCount + 1,
      strayKeys: [...state.strayKeys, { seconds, midi }],
    },
    { kind: "Wrong", step: undefined, midi },
  ];
}

/**
 * Whether a key belongs to a note of the chosen hands that still sounds at the step at the given position:
 * a note that began earlier, such as a tied or held note, or an ornamented note at that step or earlier.
 */
function isSoundingAt(position: number, midi: number, state: State): boolean {
  const current = state.slots[position];
  if (current === undefined) return false;

  const isTiedHere = (note: Step.Note) =>
    note.midi === midi && note.tiedFromPrevious;

  return (
    Step.notesFor(state.config.hands, current.step).some(isTiedHere) ||
    state.slots
      .slice(0, position + 1)
      .some((slot) =>
        Step.notesFor(state.config.hands, slot.step).some((note) =>
          isKeySoundingAt(current.step, midi, [slot.step, note]),
        ),
      )
  );
}

function setSlot(position: number, slot: Slot, state: State): State {
  const slots = [...state.slots];
  if (position >= 0 && position < slots.length) slots[position] = slot;
  return { ...state, slots };
}

/**
 * The number of steps whose windows have closed by the given time.
 * Steps are in order of due time, so these are the leading steps.
 */
function countClosedBy(seconds: number, state: State): number {
  return state.slots.filter(
    (slot) => slot.due + state.config.matchWindow <= seconds,
  ).length;
}

function missAt(state: State, position: number): Miss | undefined {
  const slot = state.slots[position];
  if (slot === undefined) return undefined;
  const midis = missedMidis(slot);
  return midis.length > 0 ? { step: position, midis } : undefined;
}

function missedMidis(slot: Slot): number[] {
  return slot.required
    .map((note) => note.midi)
    .filter((midi) => !slot.played.has(midi));
}

function noteResultsAt(
  config: Config,
  [position, slot]: readonly [number, Slot],
): NoteResult[] {
  const resultFor = (note: Step.Note): NoteResult => {
    const offset = slot.played.get(note.midi);
    return {
      stepIndex: position,
      midi: note.midi,
      hand: note.hand,
      correct: slot.played.has(note.midi),
      inTime:
        offset !== undefined && Math.abs(offset) <= config.timingTolerance,
    };
  };
  return slot.required.map(resultFor);
}

function isStruck(slot: Slot): boolean {
  return !(slot.played.size === 0 && slot.wrong.size === 0);
}

function share(count: number, total: number): number {
  return total === 0 ? 1 : count / total;
}
