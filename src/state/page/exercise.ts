/**
 * The exercise screen: works through the exercises chosen for a request one at a time, records each attempt, and judges a level check.
 * The steps of one exercise are in `exerciseRun.ts`, and the view is in `ExerciseView.tsx`.
 *
 * Exercise ids come from the seed `Main` hands to `init`, which returns the seed it leaves.
 * An exercise's id doubles as the id of the request for its excerpt, and the exercise is stored with its first attempt,
 * so that an exercise stopped early leaves nothing behind.
 */
import { last, zip } from "#core/list.ts";
import * as Random from "#core/random.ts";
import { ActionType } from "#state/app/actionType.ts";
import type { AppAction } from "#state/app/appAction.ts";
import type { Effect } from "#state/app/effect.ts";
import { type PageUpdate, pageUpdated } from "#state/app/pageUpdate.ts";
import * as ScoreEffect from "#state/effects/scoreEffects.ts";
import * as SoundEffect from "#state/effects/soundEffects.ts";
import * as Id from "#state/id.ts";
import * as ExerciseRun from "#state/page/exerciseRun.ts";
import { selectionContext } from "#state/page/selectionContext.ts";
import type { Timing } from "#state/practice/engine.ts";
import { findPiece, type Session } from "#state/session.ts";
import type { Exercise } from "#state/sightReading/exercise.ts";
import type { ExerciseAttempt } from "#state/sightReading/exerciseAttempt.ts";
import * as Level from "#state/sightReading/level.ts";
import * as Outcome from "#state/sightReading/outcome.ts";
import * as Placement from "#state/sightReading/placement.ts";
import type { Request } from "#state/sightReading/request.ts";
import * as Select from "#state/sightReading/select.ts";
import * as SightReading from "#state/sightReading.ts";

/**
 * `isKeyboardHeard` says whether a key has been played since the screen opened.
 * Until then, the first exercise waits for a key before showing anything of its excerpt; later ones of the same set go straight on.
 */
export type Model = Readonly<{
  request: Request;
  run: ExerciseRun.Run | undefined;
  upcoming: readonly (readonly [string, Select.Slot])[];
  position: number;
  total: number;
  notice: string | undefined;
  checkAttempts: readonly ExerciseAttempt[];
  verdict: Verdict | undefined;
  countdownOff: boolean;
  isKeyboardHeard: boolean;
  seed: Random.Seed;
  placementLevel: number;
  placedAt: number | undefined;
}>;

export type Verdict = Readonly<{
  passed: boolean;
  fellShort: readonly string[];
}>;

/** What the exercise screen asks of the app: to keep exercises, attempts, and the sight-reading level, and to leave the screen. */
export type AppRequest =
  | { readonly kind: "RecordExercise"; readonly exercise: Exercise }
  | {
      readonly kind: "RecordExerciseAttempt";
      readonly attempt: Omit<ExerciseAttempt, "id">;
    }
  | {
      readonly kind: "SaveSightReading";
      readonly sightReading: SightReading.SightReading;
    }
  | { readonly kind: "OpenPiece"; readonly pieceId: string }
  | { readonly kind: "Finished" };

type Next = PageUpdate<Model, AppRequest>;

export function init(
  session: Session,
  seed: Random.Seed,
  request: Request,
): readonly [Model, readonly Effect[], Random.Seed] {
  const [slots, chosenSeed] = slotsFor(session, request, seed);
  const [ids, idSeed] = Random.step(
    Random.list(slots.length, Id.generator),
    chosenSeed,
  );
  const [pageSeedStart, mainSeed] = Random.step(
    Random.int(0, 1000000000),
    idSeed,
  );
  const empty = {
    request,
    run: undefined,
    upcoming: zip(ids, slots),
    position: 0,
    total: slots.length,
    notice: shortSetNotice(session, request, slots.length),
    checkAttempts: [],
    verdict: undefined,
    countdownOff: false,
    isKeyboardHeard: false,
    seed: Random.initialSeed(pageSeedStart),
    placementLevel: Level.first,
    placedAt: undefined,
  } satisfies Model;
  const run = storedRunFor(session, request);
  const [model, effects] =
    run === undefined
      ? startNext(session, empty)
      : pageUpdated({ ...empty, run, position: 1, total: 1 });
  return [model, effects, mainSeed];
}

function slotsFor(
  session: Session,
  request: Request,
  seed: Random.Seed,
): [readonly Select.Slot[], Random.Seed] {
  const context = selectionContext(session);
  switch (request.kind) {
    case "DailySet": {
      const [slots, nextSeed] = Select.dailySet(context, seed);
      const dropped = Math.max(
        0,
        slots.length - Select.remainingToday(context),
      );
      return [slots.slice(dropped), nextSeed];
    }

    case "ExtraExercise": {
      const [slot, nextSeed] = Select.extraExercise(context, seed);
      return [maybeToList(slot), nextSeed];
    }

    case "PatternPractice": {
      const [slot, nextSeed] = Select.forPattern(request.value, context, seed);
      return [maybeToList(slot), nextSeed];
    }

    case "LevelCheck":
      return Select.levelCheck(context, seed);

    case "Placement": {
      const [slot, nextSeed] = placementSlot(session, Level.first, seed);
      return [maybeToList(slot), nextSeed];
    }

    default:
      return [[], seed];
  }
}

/** An exercise at the full bounds of the level, never seen before, whatever level the user is at. */
function placementSlot(
  session: Session,
  level: number,
  seed: Random.Seed,
): [Select.Slot | undefined, Random.Seed] {
  const context = selectionContext(session);
  const atLevel = {
    ...context,
    sightReading: { ...context.sightReading, level },
  };
  const [slots, nextSeed] = Select.levelCheck(atLevel, seed);
  return [slots[0], nextSeed];
}

/** A note for a daily set that the user's own pieces alone could not fill, when the built-in pieces are left out. */
function shortSetNotice(
  session: Session,
  request: Request,
  chosen: number,
): string | undefined {
  const context = selectionContext(session);
  if (
    request.kind === "DailySet" &&
    context.sightReading.sources === "OwnPieces" &&
    chosen < Select.remainingToday(context)
  )
    return "Too few passages from your own pieces fit your level to fill today's set. Include the built-in pieces in the options for a full set.";
  return undefined;
}

function storedRunFor(
  session: Session,
  request: Request,
): ExerciseRun.Run | undefined {
  switch (request.kind) {
    case "RepeatExercise": {
      const exercise = findExercise(session, request.value);
      return exercise === undefined ? undefined : ExerciseRun.stored(exercise);
    }

    case "ViewAttempt": {
      const attempt = session.data.exerciseAttempts.find(
        (each) => each.id === request.value,
      );
      const exercise = attempt && findExercise(session, attempt.exerciseId);
      return attempt && exercise
        ? ExerciseRun.past(exercise, attempt)
        : undefined;
    }

    default:
      return undefined;
  }
}

/** Moves on to the next chosen exercise and asks for its excerpt, skipping any whose piece is gone. */
function startNext(session: Session, model: Model): PageUpdate<Model, never> {
  const [first] = model.upcoming;
  if (first === undefined) return pageUpdated({ ...model, run: undefined });
  const [id, slot] = first;
  const next = {
    ...model,
    upcoming: model.upcoming.slice(1),
    position: model.position + 1,
  };
  const piece = findPiece(slot.source.pieceId, session);
  if (piece === undefined) return skip(session, next);
  return pageUpdated(
    {
      ...next,
      run: ExerciseRun.fresh(
        session.now,
        Outcome.attemptKind(model.request, slot.role),
        id,
        slot,
      ),
    },
    [
      ScoreEffect.buildExcerpt(id, piece, {
        firstMeasure: slot.firstMeasure,
        lastMeasure: slot.lastMeasure,
        adaptations: slot.adaptations,
        tempoBpm: slot.tempoBpm,
      }),
    ],
  );
}

function skip(session: Session, model: Model): PageUpdate<Model, never> {
  return startNext(session, {
    ...model,
    notice: `Exercise ${model.position} could not be prepared and was skipped.`,
  });
}

// UPDATE

export function update(
  session: Session,
  action: AppAction,
  model: Model,
): Next {
  switch (action.type) {
    case ActionType.EXERCISE_SCORE_LOADED:
      return pageUpdated(
        mapRun(
          (run) =>
            ExerciseRun.loaded(
              session,
              model.isKeyboardHeard,
              action.steps,
              run,
            ),
          model,
        ),
      );

    case ActionType.EXERCISE_SCORE_FAILED:
      return skip(session, model);

    case ActionType.EXERCISE_INTRODUCTION_DONE:
      return pageUpdated(
        mapRun(
          (run) => ({
            ...run,
            phase: {
              kind: "Looking",
              startedAt: session.now,
              heard: undefined,
            },
          }),
          model,
        ),
      );

    case ActionType.EXERCISE_START_PRESSED:
      return begin(session, model);

    case ActionType.EXERCISE_COUNTDOWN_TOGGLED:
      return pageUpdated({ ...model, countdownOff: !model.countdownOff });

    case ActionType.EXERCISE_STOP_PRESSED:
      return pageUpdated(
        model,
        [SoundEffect.stopPlayback()],
        [{ kind: "Finished" }],
      );

    case ActionType.EXERCISE_NEXT_PRESSED:
      return moveOn(session, model);

    case ActionType.EXERCISE_AGAIN_PRESSED:
      return again(session, model);

    case ActionType.EXERCISE_OPEN_PIECE_PRESSED:
      return pageUpdated(
        model,
        [SoundEffect.stopPlayback()],
        [{ kind: "OpenPiece", pieceId: action.pieceId }],
      );

    case ActionType.EXERCISE_RETRY_PRESSED: {
      const [retried, effects] = init(session, model.seed, model.request);
      return pageUpdated(
        { ...retried, isKeyboardHeard: model.isKeyboardHeard },
        effects,
      );
    }

    case ActionType.EXERCISE_DONE_PRESSED:
      return pageUpdated(model, [], [{ kind: "Finished" }]);

    default:
      return pageUpdated(model);
  }
}

function again(session: Session, model: Model): PageUpdate<Model, never> {
  const { run } = model;
  const repeat =
    run &&
    storedRunFor(session, { kind: "RepeatExercise", value: run.exercise.id });
  if (run === undefined || repeat === undefined) return pageUpdated(model);
  return pageUpdated({
    ...model,
    run: ExerciseRun.again(session.now, repeat.exercise, run),
  });
}

function moveOn(session: Session, model: Model): Next {
  if (model.request.kind === "Placement") return movePlacement(session, model);
  if (
    model.request.kind === "LevelCheck" &&
    model.upcoming.length === 0 &&
    model.verdict === undefined
  ) {
    const outcome = Outcome.afterLevelCheck(
      session.now,
      sightReadingOf(session),
      model.checkAttempts,
    );
    return pageUpdated(
      {
        ...model,
        run: undefined,
        verdict: { passed: outcome.passed, fellShort: outcome.fellShort },
      },
      [],
      maybeToList(outcome.raised).map(
        (raised) =>
          ({ kind: "SaveSightReading", sightReading: raised }) as const,
      ),
    );
  }
  if (model.upcoming.length === 0)
    return pageUpdated(model, [], [{ kind: "Finished" }]);
  return startNext(session, { ...model, notice: undefined });
}

/** Decides from the exercise just read whether to read the next level or to place the user. */
function movePlacement(session: Session, model: Model): Next {
  const lastAttempt = last(model.checkAttempts);
  const next =
    lastAttempt &&
    Placement.afterExercise(model.placementLevel, lastAttempt.notes);
  switch (next?.kind) {
    case "ReadLevel":
      return readPlacementLevel(session, next.value, model);

    case "PlacedAt":
      return placeAt(session, next.value, model);

    case undefined:
      return pageUpdated(model, [], [{ kind: "Finished" }]);
  }
}

function readPlacementLevel(
  session: Session,
  level: number,
  model: Model,
): Next {
  const [slot, chosenSeed] = placementSlot(session, level, model.seed);
  if (slot === undefined)
    return placeAt(session, Placement.whenNoneFits(level), model);
  const [id, idSeed] = Random.step(Id.generator, chosenSeed);
  return startNext(session, {
    ...model,
    upcoming: [[id, slot]],
    seed: idSeed,
    placementLevel: level,
    notice: undefined,
  });
}

function placeAt(session: Session, level: number, model: Model): Next {
  return pageUpdated(
    { ...model, run: undefined, placedAt: level },
    [],
    [
      {
        kind: "SaveSightReading",
        sightReading: Outcome.afterPlacement(
          session.now,
          level,
          sightReadingOf(session),
        ),
      },
    ],
  );
}

function begin(session: Session, model: Model): PageUpdate<Model, never> {
  const { run } = model;
  if (run === undefined || run.phase.kind !== "Looking")
    return pageUpdated(model);
  const [started, effects] = ExerciseRun.begin(session, run);
  return pageUpdated({ ...model, run: started }, effects);
}

// EVENTS

export function onExcerptBuilt(
  requestId: string,
  musicXml: string,
  model: Model,
): Model {
  return isAwaiting(requestId, model)
    ? mapRun((run) => ExerciseRun.built(musicXml, run), model)
    : model;
}

export function onExcerptFailed(
  session: Session,
  requestId: string,
  model: Model,
): Next {
  return isAwaiting(requestId, model)
    ? skip(session, model)
    : pageUpdated(model);
}

function isAwaiting(requestId: string, model: Model): boolean {
  const { run } = model;
  return (
    run !== undefined &&
    run.exercise.id === requestId &&
    run.phase.kind === "Building"
  );
}

/** Starts playing when the look phase's countdown runs out, unless the user turned it off. */
export function onTick(session: Session, model: Model): Next {
  const phase = model.run?.phase;
  if (
    phase?.kind === "Looking" &&
    ExerciseRun.isLookOver(session, phase.startedAt) &&
    !(model.countdownOff && isCountdownOptional(session))
  )
    return begin(session, model);
  return pageUpdated(model);
}

/** The look phase's countdown can be turned off at Level 2 and below. */
export function isCountdownOptional(session: Session): boolean {
  return sightReadingOf(session).level <= 2;
}

export function onPlaybackStarted(originMs: number, model: Model): Model {
  return mapRun((run) => ExerciseRun.withOrigin(originMs, run), model);
}

export function onPlaybackPosition(index: number, model: Model): Model {
  return mapRun((run) => ExerciseRun.reach(index, run), model);
}

/** Scores the exercise once its playback ends, and records the attempt, and the exercise with its first attempt. */
export function onPlaybackEnded(session: Session, model: Model): Next {
  const finished = model.run && ExerciseRun.finish(session.now, model.run);
  if (finished === undefined) return pageUpdated(model);
  const [run, attempt] = finished;
  const recordExercise = run.isRecorded
    ? []
    : [{ kind: "RecordExercise", exercise: run.exercise } as const];
  return pageUpdated(
    {
      ...model,
      run: { ...run, isRecorded: true },
      checkAttempts: [...model.checkAttempts, { id: "", ...attempt }],
    },
    [],
    [...recordExercise, { kind: "RecordExerciseAttempt", attempt }],
  );
}

/**
 * Lets an exercise waiting for a key go on, marks a key while playing, remembers it while the user looks the excerpt over,
 * and sounds it when the user has chosen to hear their own notes.
 */
export function onNoteOn(
  session: Session,
  timing: Timing,
  midi: number,
  model: Model,
): Next {
  const struck = mapRun(
    (run) =>
      ExerciseRun.strike(timing, midi, ExerciseRun.checked(session, midi, run)),
    { ...model, isKeyboardHeard: true },
  );
  if (!session.data.settings.hearOwnNotes) return pageUpdated(struck);
  return pageUpdated(struck, [
    SoundEffect.playNotes(session.data.settings.soundOutput, [
      { midi, durationSeconds: 0.6 },
    ]),
  ]);
}

// HELPERS

function mapRun(
  change: (run: ExerciseRun.Run) => ExerciseRun.Run,
  model: Model,
): Model {
  return { ...model, run: model.run && change(model.run) };
}

function findExercise(
  session: Session,
  exerciseId: string,
): Exercise | undefined {
  return session.data.exercises.find((exercise) => exercise.id === exerciseId);
}

function sightReadingOf(session: Session): SightReading.SightReading {
  return session.data.sightReading ?? SightReading.default_;
}

function maybeToList<T>(item: T | undefined): T[] {
  return item === undefined ? [] : [item];
}
