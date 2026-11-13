/**
 * The scales exercise screen: plays the items of a request from memory one at a time, records each attempt, and judges a level check.
 * A practice sitting plays its one item as several runs in a row, and can add one more run after the last.
 * The steps of one item are in `ScalesExerciseRun`, and the view is in `ScalesExerciseView`.
 *
 * `init` takes the seed `Main` owns, for choosing a level check's items, and returns the seed it leaves.
 * The `Finished` request asks the app to leave the screen for the scales home.
 */

import type * as Random from "#core/random.ts";
import type { Posix } from "#core/time.ts";
import { ActionType } from "#state/app/actionType.ts";
import type { AppAction } from "#state/app/appAction.ts";
import type { Effect } from "#state/app/effect.ts";
import { type PageUpdate, pageUpdated } from "#state/app/pageUpdate.ts";
import * as SoundEffect from "#state/effects/soundEffects.ts";
import type { Run } from "#state/page/scalesExerciseRun.ts";
import * as ScalesExerciseRun from "#state/page/scalesExerciseRun.ts";
import type { Timing } from "#state/practice/engine.ts";
import type { Attempt } from "#state/scales/attempt.ts";
import * as Check from "#state/scales/check.ts";
import * as Choice from "#state/scales/choice.ts";
import type { Item } from "#state/scales/item.ts";
import * as Level from "#state/scales/level.ts";
import type { Request } from "#state/scales/request.ts";
import * as Requirements from "#state/scales/requirements.ts";
import * as Standing from "#state/scales/standing.ts";
import type { Scales } from "#state/scales.ts";
import type { Step } from "#state/score/step.ts";
import type { Session } from "#state/session.ts";

/**
 * `position` is the number of the item or run being played within the request, out of `total`.
 * `checkAttempts` are the attempts of a level check so far, and `verdict` its result once every item is played.
 */
export type Model = Readonly<{
  request: Request;
  run: Run | undefined;
  upcoming: readonly Item[];
  level: number;
  position: number;
  total: number;
  notice: string | undefined;
  checkAttempts: readonly Attempt[];
  verdict: Verdict | undefined;
}>;

/** A level check's result: whether it passed, and the ids of the items that fell short. */
export type Verdict = Readonly<{
  passed: boolean;
  fellShort: readonly string[];
}>;

/** What the scales exercise asks of the app: to keep attempts and the scales record, to open an item, and to leave the screen. */
export type AppRequest =
  | {
      readonly kind: "RecordScaleAttempt";
      readonly attempt: Omit<Attempt, "id">;
    }
  | { readonly kind: "SaveScales"; readonly scales: Scales }
  | { readonly kind: "OpenItem"; readonly itemId: string }
  | { readonly kind: "Finished" };

type Next = PageUpdate<Model, AppRequest>;

export function init(
  session: Session,
  seed: Random.Seed,
  request: Request,
): readonly [Model, readonly Effect[], Random.Seed] {
  const scales = session.data.scales;
  if (scales === undefined) return [forItems(request, 0, []), [], seed];
  const [items, leftSeed] = itemsFor(session, scales, seed, request);
  return [forItems(request, scales.level, items), [], leftSeed];
}

function itemsFor(
  session: Session,
  scales: Scales,
  seed: Random.Seed,
  request: Request,
): readonly [readonly Item[], Random.Seed] {
  switch (request.kind) {
    case "LevelCheck":
      return Check.choose(seed, Requirements.forLevel(scales.level));
    case "PlayItem": {
      const item = Requirements.find(request.value);
      return [item === undefined ? [] : [item], seed];
    }
    case "Practice": {
      const item = Requirements.find(request.value);
      const runs = Choice.runsFor(
        session.zone,
        request.value,
        session.data.scaleAttempts,
      );
      return [
        item === undefined
          ? []
          : Array.from({ length: Math.max(0, runs) }, () => item),
        seed,
      ];
    }
  }
}

/** Plays the given items one after another at the given scales level. */
export function forItems(
  request: Request,
  level: number,
  items: readonly Item[],
): Model {
  const empty = {
    request,
    run: undefined,
    upcoming: items,
    level,
    position: 0,
    total: items.length,
    notice: undefined,
    checkAttempts: [],
    verdict: undefined,
  } satisfies Model;
  return startNext(empty);
}

function startNext(model: Model): Model {
  const [item, ...rest] = model.upcoming;
  if (item === undefined) return { ...model, run: undefined };
  return {
    ...model,
    run: ScalesExerciseRun.fresh(
      model.level,
      ScalesExerciseRun.attemptKind(model.request),
      item,
    ),
    upcoming: rest,
    position: model.position + 1,
  };
}

// UPDATE

export function update(
  session: Session,
  action: AppAction,
  model: Model,
): Next {
  switch (action.type) {
    case ActionType.SCALES_EXERCISE_SCORE_LOADED:
      return scoreLoaded(session, action.steps, model);
    case ActionType.SCALES_EXERCISE_SCORE_FAILED:
      return moveOn(session, {
        ...model,
        notice: `Exercise ${model.position} could not be prepared and was skipped.`,
      });
    case ActionType.SCALES_EXERCISE_START_PRESSED:
      return startPressed(session, model);
    case ActionType.SCALES_EXERCISE_STOP_PRESSED:
      return pageUpdated(mapRun(ScalesExerciseRun.stop, model), [
        SoundEffect.stopPlayback(),
      ]);
    case ActionType.SCALES_EXERCISE_AGAIN_PRESSED:
      return pageUpdated(
        model.request.kind === "LevelCheck"
          ? model
          : mapRun(ScalesExerciseRun.again, model),
      );
    case ActionType.SCALES_EXERCISE_OPEN_ITEM_PRESSED:
      return pageUpdated(
        model,
        [SoundEffect.stopPlayback()],
        [{ kind: "OpenItem", itemId: action.itemId }],
      );
    case ActionType.SCALES_EXERCISE_NEXT_PRESSED:
      return nextPressed(session, model);
    case ActionType.SCALES_EXERCISE_ONCE_MORE_PRESSED:
      return pageUpdated(onceMore(model));
    case ActionType.SCALES_EXERCISE_DONE_PRESSED:
      return pageUpdated(
        model,
        [SoundEffect.stopPlayback()],
        [{ kind: "Finished" }],
      );
    default:
      return pageUpdated(model);
  }
}

function scoreLoaded(
  session: Session,
  steps: readonly Step[],
  model: Model,
): Next {
  if (model.run === undefined) return pageUpdated(model);
  const [run, effects] = ScalesExerciseRun.loaded(session, steps, model.run);
  return pageUpdated({ ...model, run }, effects);
}

/** Goes on, and in a practice sitting counts the next run in as soon as its score is rendered, since its item is already known. */
function nextPressed(session: Session, model: Model): Next {
  const [moved, effects, requests] = moveOn(session, {
    ...model,
    notice: undefined,
  });
  return pageUpdated(
    model.request.kind === "Practice"
      ? mapRun(ScalesExerciseRun.startingOnceLoaded, moved)
      : moved,
    effects,
    requests,
  );
}

function startPressed(session: Session, model: Model): Next {
  if (model.run === undefined) return pageUpdated(model);
  const [started, effects] = ScalesExerciseRun.begin(session, model.run);
  return pageUpdated({ ...model, run: started }, effects);
}

/** Goes on to the next item, or else judges a level check, or else leaves the screen. */
function moveOn(session: Session, model: Model): Next {
  const { scales } = session.data;
  if (model.upcoming.length > 0) return pageUpdated(startNext(model));
  if (model.request.kind === "LevelCheck" && scales !== undefined) {
    const verdict = Standing.checkVerdict(model.checkAttempts);
    const raised = raisedAfterCheck(session.now, scales, verdict);
    return pageUpdated(
      { ...model, run: undefined, verdict },
      [],
      raised === undefined
        ? []
        : [{ kind: "SaveScales", scales: raised } as const],
    );
  }
  return pageUpdated(model, [], [{ kind: "Finished" }]);
}

/** Adds a run of the item just played to the end of a practice sitting, and counts it in as soon as its score is rendered. */
function onceMore(model: Model): Model {
  if (
    model.request.kind === "Practice" &&
    model.upcoming.length === 0 &&
    model.run !== undefined
  )
    return mapRun(
      ScalesExerciseRun.startingOnceLoaded,
      startNext({
        ...model,
        upcoming: [model.run.item],
        total: model.total + 1,
        notice: undefined,
      }),
    );
  return model;
}

/** The scales record after a level check: one level higher, at most the highest, when it passed, and unchanged otherwise. */
export function raisedAfterCheck(
  now: Posix,
  scales: Scales,
  verdict: Verdict,
): Scales | undefined {
  if (verdict.passed && scales.level < Level.highest)
    return { ...scales, level: scales.level + 1, levelSetAt: now };
  return undefined;
}

// EVENTS

export function onTick(_session: Session, model: Model): Next {
  return pageUpdated(model);
}

export function onPlaybackStarted(originMs: number, model: Model): Model {
  return mapRun((run) => ScalesExerciseRun.withOrigin(originMs, run), model);
}

export function onPlaybackPosition(index: number, model: Model): Model {
  return mapRun((run) => ScalesExerciseRun.reach(index, run), model);
}

/** Scores the item once its playback ends, and records the attempt. */
export function onPlaybackEnded(session: Session, model: Model): Next {
  const finished =
    model.run === undefined
      ? undefined
      : ScalesExerciseRun.finish(session.now, model.run);
  if (finished === undefined) return pageUpdated(model);
  const [run, buildAttempt] = finished;
  const { id: _id, ...attempt } = buildAttempt("");
  return pageUpdated(
    {
      ...model,
      run,
      checkAttempts: [...model.checkAttempts, buildAttempt("")],
    },
    [],
    [{ kind: "RecordScaleAttempt", attempt }],
  );
}

/** Marks a key while playing, and sounds it when the user has chosen to hear their own notes. */
export function onNoteOn(
  session: Session,
  timing: Timing,
  midi: number,
  model: Model,
): Next {
  const { settings } = session.data;
  return pageUpdated(
    mapRun((run) => ScalesExerciseRun.strike(timing, midi, run), model),
    settings.hearOwnNotes
      ? [
          SoundEffect.playNotes(settings.soundOutput, [
            { midi, durationSeconds: 0.6 },
          ]),
        ]
      : [],
  );
}

function mapRun(change: (run: Run) => Run, model: Model): Model {
  return {
    ...model,
    run: model.run === undefined ? undefined : change(model.run),
  };
}
