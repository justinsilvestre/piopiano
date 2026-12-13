/**
 * One exercise on the exercise screen, from building its excerpt to its result:
 * the excerpt is built and shown, looked over, played once at a steady tempo, and scored.
 */
import { idiv } from "#core/basics.ts";
import type { Posix } from "#core/time.ts";
import type { Update } from "#state/app/updated.ts";
import type * as NoteColors from "#state/noteColors.ts";
import * as PiecePlay from "#state/page/piecePlay.ts";
import type * as Engine from "#state/play/engine.ts";
import type { Timing } from "#state/practice/engine.ts";
import * as NoteColoring from "#state/score/noteColoring.ts";
import type { Step } from "#state/score/step.ts";
import type { Session } from "#state/session.ts";
import type { Exercise } from "#state/sightReading/exercise.ts";
import type {
  ExerciseAttempt,
  Kind,
  PatternResult,
} from "#state/sightReading/exerciseAttempt.ts";
import * as Level from "#state/sightReading/level.ts";
import * as Outcome from "#state/sightReading/outcome.ts";
import * as Pattern from "#state/sightReading/pattern.ts";
import * as Select from "#state/sightReading/select.ts";
import * as Standing from "#state/sightReading/standing.ts";

/**
 * `exercise` has no MusicXML until its excerpt is built. `role` is the exercise's part in a set, and `undefined` for one read again.
 * `isRecorded` says whether the exercise is already stored. `steps` are the excerpt's own steps once it is shown.
 */
export type Run = Readonly<{
  exercise: Exercise;
  role: Select.Role | undefined;
  kind: Kind;
  isRecorded: boolean;
  steps: readonly Step[];
  phase: Phase;
}>;

/**
 * `Building` waits for the excerpt and `Rendering` for the notation.
 * `Checking` waits for a key, which shows that the keyboard is heard, before anything of the excerpt is shown. `Introducing` shows a new pattern's card.
 * `Looking` counts down from the time it began, and holds the last note the user struck meanwhile, if any. `Reviewing` shows the result of an earlier attempt.
 */
export type Phase =
  | { kind: "Building" }
  | { kind: "Rendering" }
  | { kind: "Checking" }
  | { kind: "Introducing"; value: string }
  | { kind: "Looking"; startedAt: Posix; heard: number | undefined }
  | { kind: "Playing"; play: PiecePlay.Run; cursor: number }
  | ({ kind: "Finished" } & Done)
  | { kind: "Reviewing"; value: ExerciseAttempt };

/** A completed run, its scores, and its outcome per pattern. `play` keeps the marks of the notation. */
export type Done = Readonly<{
  play: PiecePlay.Run;
  summary: Engine.Summary;
  patternResults: readonly PatternResult[];
}>;

/** A newly chosen exercise with the given id, whose excerpt is still to be built. */
export function fresh(
  now: Posix,
  kind: Kind,
  id: string,
  slot: Select.Slot,
): Run {
  return {
    exercise: {
      id,
      pieceId: slot.source.pieceId,
      firstMeasure: slot.firstMeasure,
      lastMeasure: slot.lastMeasure,
      adaptations: slot.adaptations,
      level: slot.level,
      patternIds: slot.patternIds,
      tempoBpm: slot.tempoBpm,
      musicXml: "",
      createdAt: now,
    },
    role: slot.role,
    kind,
    isRecorded: false,
    steps: [],
    phase: { kind: "Building" },
  };
}

/** The colors a run's notes are drawn in. Only an exercise read again, which leaves the user's standing as it is, is drawn with them. */
export function noteColoring(
  noteColors: NoteColors.NoteColors,
  run: Run,
): NoteColoring.NoteColoring | undefined {
  return run.kind === "Repeat"
    ? NoteColoring.inSignatureKeys(noteColors)
    : undefined;
}

/** A stored exercise to read again. */
export function stored(exercise: Exercise): Run {
  return {
    exercise,
    role: undefined,
    kind: "Repeat",
    isRecorded: true,
    steps: [],
    phase: { kind: "Rendering" },
  };
}

/** The result of an earlier attempt at a stored exercise. */
export function past(exercise: Exercise, attempt: ExerciseAttempt): Run {
  return {
    exercise,
    role: undefined,
    kind: attempt.kind,
    isRecorded: true,
    steps: [],
    phase: { kind: "Reviewing", value: attempt },
  };
}

/** The same exercise read again, with the notation already shown, starting at the look phase. */
export function again(now: Posix, exercise: Exercise, run: Run): Run {
  if (run.steps.length === 0) return stored(exercise);
  return {
    exercise,
    role: undefined,
    kind: "Repeat",
    isRecorded: true,
    steps: run.steps,
    phase: { kind: "Looking", startedAt: now, heard: undefined },
  };
}

export function built(musicXml: string, run: Run): Run {
  return {
    ...run,
    exercise: { ...run.exercise, musicXml },
    phase: { kind: "Rendering" },
  };
}

/**
 * Takes the steps of the shown excerpt, works out the patterns it contains, and goes on to the look phase,
 * first showing the card of a pattern the user has not met yet.
 * Until the keyboard has been heard, it waits for a key instead.
 */
export function loaded(
  session: Session,
  isKeyboardHeard: boolean,
  steps: readonly Step[],
  run: Run,
): Run {
  const withSteps: Run = {
    ...run,
    steps,
    exercise: {
      ...run.exercise,
      patternIds: Pattern.keepingExpectedKey(
        run.exercise.patternIds,
        Pattern.present(steps),
      ),
    },
  };
  if (run.phase.kind !== "Rendering") return withSteps;
  if (!isKeyboardHeard) return { ...withSteps, phase: { kind: "Checking" } };
  return { ...withSteps, phase: opening(session, undefined, withSteps) };
}

/** Goes on from waiting for a key to the look phase, or first to a new pattern's card, once the given key is heard. */
export function checked(session: Session, midi: number, run: Run): Run {
  if (run.phase.kind !== "Checking") return run;
  return { ...run, phase: opening(session, midi, run) };
}

function opening(session: Session, heard: number | undefined, run: Run): Phase {
  const patternId = introducedPatternId(session, run);
  if (patternId !== undefined) return { kind: "Introducing", value: patternId };
  return { kind: "Looking", startedAt: session.now, heard };
}

function introducedPatternId(session: Session, run: Run): string | undefined {
  if (run.role?.kind !== "Stretch") return undefined;
  const standing = Standing.standing(
    run.role.value,
    session.data.exercises,
    session.data.exerciseAttempts,
  );
  return standing === "ComingUp" ? run.role.value : undefined;
}

export function focusPatternId(run: Run): string | undefined {
  return run.role === undefined ? undefined : Select.rolePatternId(run.role);
}

export function lookSecondsLeft(session: Session, startedAt: Posix): number {
  return (
    Level.bounds(lookLevel(session)).lookTimeSeconds -
    idiv(session.now - startedAt, 1000)
  );
}

export function isLookOver(session: Session, startedAt: Posix): boolean {
  return lookSecondsLeft(session, startedAt) <= 0;
}

function lookLevel(session: Session): number {
  return session.data.sightReading?.level ?? Level.first;
}

// PLAYING

/**
 * Starts playing the excerpt at the exercise's tempo, after a count-in.
 * The user plays every note of the excerpt with no accompaniment, since a one-hand excerpt already holds only the hand to read.
 */
export function begin(session: Session, run: Run): Update<Run> {
  const setup = {
    hands: "Both",
    tempoPercent: tempoPercentFor(run),
    metronome: false,
    output: session.data.settings.soundOutput,
    playOtherHand: session.data.settings.playOtherHand,
    now: session.now,
  } satisfies PiecePlay.Setup;
  const started = PiecePlay.startWithTolerance(
    Level.bounds(run.exercise.level).timingToleranceBeats,
    setup,
    run.steps,
  );
  if (started === undefined) return [run, []];
  const [play, effect] = started;
  return [{ ...run, phase: { kind: "Playing", play, cursor: 0 } }, [effect]];
}

/** The exercise's tempo as a share of the tempo the excerpt is written in. */
function tempoPercentFor(run: Run): number {
  const [first] = run.steps;
  if (first === undefined) return 100;
  return Math.round((run.exercise.tempoBpm * 100) / Math.max(1, first.bpm));
}

export function withOrigin(originMs: number, run: Run): Run {
  return mapPlay(
    (play, cursor) => ({
      kind: "Playing",
      play: PiecePlay.withOrigin(originMs, play),
      cursor,
    }),
    run,
  );
}

export function reach(index: number, run: Run): Run {
  return mapPlay((play, cursor) => {
    const reached = PiecePlay.reach(index, play);
    return {
      kind: "Playing",
      play: reached,
      cursor: PiecePlay.cursorIndex(reached) ?? cursor,
    };
  }, run);
}

/** Marks a key struck while playing, or remembers it while the user looks the excerpt over. */
export function strike(timing: Timing, midi: number, run: Run): Run {
  if (run.phase.kind === "Looking")
    return {
      ...run,
      phase: { kind: "Looking", startedAt: run.phase.startedAt, heard: midi },
    };
  return mapPlay(
    (play, cursor) => ({
      kind: "Playing",
      play: PiecePlay.strike(timing, midi, play),
      cursor,
    }),
    run,
  );
}

/** The last note struck while the user looks the excerpt over, which shows that their instrument is heard. */
export function heardWhileLooking(run: Run): number | undefined {
  return run.phase.kind === "Looking" ? run.phase.heard : undefined;
}

function mapPlay(
  change: (play: PiecePlay.Run, cursor: number) => Phase,
  run: Run,
): Run {
  if (run.phase.kind !== "Playing") return run;
  return { ...run, phase: change(run.phase.play, run.phase.cursor) };
}

/**
 * Scores a run that has reached its end, and gives the attempt to record, which has no id yet.
 */
export function finish(
  now: Posix,
  run: Run,
): readonly [Run, Omit<ExerciseAttempt, "id">] | undefined {
  if (run.phase.kind !== "Playing") return undefined;
  const summary = PiecePlay.finish(run.phase.play);
  const done = {
    play: PiecePlay.closed(run.phase.play),
    summary,
    patternResults: Outcome.patternResults(
      run.steps,
      run.exercise.patternIds,
      summary.perNote,
    ),
  } satisfies Done;
  return [
    { ...run, phase: { kind: "Finished", ...done } },
    attemptFor(now, run, done),
  ];
}

function attemptFor(
  now: Posix,
  run: Run,
  done: Done,
): Omit<ExerciseAttempt, "id"> {
  return {
    exerciseId: run.exercise.id,
    kind: run.kind,
    notes: done.summary.notes,
    timing: done.summary.timing,
    flow: done.summary.flow,
    patternResults: done.patternResults,
    tempoBpm: run.exercise.tempoBpm,
    startedAt: PiecePlay.startedAt(done.play),
    durationMs: now - PiecePlay.startedAt(done.play),
  };
}
