/**
 * A run in Play mode: the count-in, the cursor moving on at a steady tempo, and the scoring of what the user plays.
 * Times the platform reports are converted here to seconds from the playback origin, the moment the count-in starts.
 */
import { zip } from "#core/list.ts";
import type { Posix } from "#core/time.ts";
import type { Effect } from "#state/app/effect.ts";
import * as SoundEffect from "#state/effects/soundEffects.ts";
import type { Review } from "#state/page/pieceReview.ts";
import * as Engine from "#state/play/engine.ts";
import * as Timing from "#state/play/timing.ts";
import type { Timing as InputTiming } from "#state/practice/engine.ts";
import type { Hands } from "#state/score/hand.ts";
import type { TimeSignature } from "#state/score/measure.ts";
import type { Click, ScheduledStep } from "#state/score/schedule.ts";
import type { Step } from "#state/score/step.ts";
import type { SoundOutput } from "#state/settings.ts";

export type Run = State;

/**
 * `position` is the position among the steps of the step the cursor last reached, or `undefined` during the count-in.
 * `originMs` is the wall-clock time of the playback origin in milliseconds, once the platform has reported it.
 * `countInClicks` and `pieceClicks` are the clicks before and during the piece, kept so the metronome can be turned on or off during the run.
 */
type State = Readonly<{
  engine: Engine.Engine;
  startedAt: Posix;
  originMs: number | undefined;
  steps: readonly Step[];
  dueTimes: readonly number[];
  position: number | undefined;
  countInClicks: readonly Click[];
  pieceClicks: readonly Click[];
}>;

/** `playOtherHand` is whether the playback sounds the notes of the hands the user is not playing. */
export type Setup = Readonly<{
  hands: Hands;
  tempoPercent: number;
  metronome: boolean;
  output: SoundOutput;
  playOtherHand: boolean;
  now: Posix;
}>;

/** The marks of a step the cursor has left behind. */
export type EarlierMarks = Readonly<{
  index: number;
  marks: Engine.Marks;
}>;

/**
 * Starts a run of the given steps and the playback that drives it, or gives `undefined` when there is nothing to play.
 * The count-in lasts one measure of the first step's time signature.
 */
export function start(
  setup: Setup,
  steps: readonly Step[],
): readonly [Run, Effect] | undefined {
  return startWithTolerance(0.25, setup, steps);
}

/** Starts a run as `start` does, counting a correct note as in time within the given fraction of a beat. */
export function startWithTolerance(
  toleranceBeats: number,
  setup: Setup,
  steps: readonly Step[],
): readonly [Run, Effect] | undefined {
  const plan = Timing.planWithTolerance(
    toleranceBeats,
    timeSignatureAt(steps),
    { hands: setup.hands, tempoPercent: setup.tempoPercent },
    steps,
  );
  const engine = Engine.start(plan.config, zip(steps, plan.dueTimes));
  if (Engine.isFinished(engine) || steps.length === 0) return undefined;
  const run: Run = {
    engine,
    startedAt: setup.now,
    originMs: undefined,
    steps,
    dueTimes: plan.dueTimes,
    position: undefined,
    countInClicks: plan.countInClicks,
    pieceClicks: plan.pieceClicks,
  };
  return [
    run,
    SoundEffect.startPlayback(
      setup.output,
      false,
      setup.playOtherHand ? plan.accompaniment : silenced(plan.accompaniment),
      clicks(setup.metronome, run),
    ),
  ];
}

/** The same steps with no notes, so that playback still reaches each step on time without sounding anything. */
function silenced(steps: readonly ScheduledStep[]): readonly ScheduledStep[] {
  return steps.map((step) => ({ ...step, notes: [] }));
}

/** The run's metronome clicks: the count-in, followed by a click on every beat of the piece when the metronome is on. */
export function clicks(metronome: boolean, run: Run): readonly Click[] {
  return metronome
    ? [...run.countInClicks, ...run.pieceClicks]
    : run.countInClicks;
}

function timeSignatureAt(steps: readonly Step[]): TimeSignature {
  return steps[0]?.timeSignature ?? { beats: 4, beatType: 4 };
}

export function withOrigin(originMs: number, run: Run): Run {
  return { ...run, originMs };
}

/** Records that the cursor has reached the step with the given index. An index that belongs to no step of the run changes nothing. */
export function reach(stepIndex: number, run: Run): Run {
  const position = run.steps.findIndex((step) => step.index === stepIndex);
  return position === -1
    ? run
    : { ...run, engine: Engine.passed(position, run.engine)[0], position };
}

/**
 * Records a key struck on the instrument or on the screen.
 * A key struck on the screen has no precise time, so it is taken as struck when the step the cursor is at was due.
 */
export function strike(timing: InputTiming, midi: number, run: Run): Run {
  const seconds = secondsFor(timing, run);
  return seconds === undefined
    ? run
    : { ...run, engine: Engine.noteOn(seconds, midi, run.engine)[0] };
}

function secondsFor(timing: InputTiming, run: State): number | undefined {
  if (timing.kind === "Timed")
    return run.originMs === undefined
      ? undefined
      : (timing.value - run.originMs) / 1000;
  return run.position === undefined ? undefined : run.dueTimes[run.position];
}

export function finish(run: Run): Engine.Summary {
  return Engine.finish(Engine.passed(run.steps.length, run.engine)[0]);
}

/**
 * The mistakes of a run stopped early, over the steps the cursor has reached.
 * Notes of the step the cursor is at, whose time has not passed, are not counted as missed.
 */
export function reviewSoFar(run: Run, tempoPercent: number): Review {
  const hands = run.engine.config.hands;
  if (run.position === undefined)
    return { hands, tempoPercent, steps: [], mistakes: [] };
  const steps = run.steps.slice(0, run.position + 1);
  const reached = new Set(steps.map((step) => step.index));
  const current = steps.at(-1)?.index;
  const mistakes = Engine.finish(run.engine)
    .mistakes.filter((stepMistakes) => reached.has(stepMistakes.step))
    .map((stepMistakes) =>
      stepMistakes.step === current
        ? { ...stepMistakes, missed: [] }
        : stepMistakes,
    )
    .filter(
      (stepMistakes) =>
        stepMistakes.wrong.length > 0 || stepMistakes.missed.length > 0,
    );
  return { hands, tempoPercent, steps, mistakes };
}

/** The run with every step's window closed, so that the notes of the steps reached last that were never struck show as missed. */
export function closed(run: Run): Run {
  return { ...run, engine: Engine.passed(run.steps.length, run.engine)[0] };
}

export function startedAt(run: Run): Posix {
  return run.startedAt;
}

/** The index of the step the cursor last reached, or `undefined` during the count-in. */
export function cursorIndex(run: Run): number | undefined {
  return run.position === undefined
    ? undefined
    : run.steps[run.position]?.index;
}

export function countingIn(run: Run): boolean {
  return run.position === undefined;
}

/** The marks of the step the cursor is at. */
export function marks(run: Run): Engine.Marks {
  return run.position === undefined
    ? { correct: [], wrong: [], missed: [] }
    : Engine.marks(run.position, run.engine);
}

/** The marks of the steps the cursor has passed. */
export function earlierMarks(run: Run): EarlierMarks[] {
  if (run.position === undefined) return [];
  return run.steps.slice(0, run.position).map((step, earlier) => ({
    index: step.index,
    marks: Engine.marks(earlier, run.engine),
  }));
}
