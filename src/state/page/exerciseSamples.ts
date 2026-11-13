/**
 * A development-only page that shows a few example exercises for each pattern of a level, taken from the exercise index,
 * so that the results of a change to the analysis can be looked over.
 * The picks depend only on the index and the shuffle count, so reloading after the index is rebuilt shows comparable examples.
 * The view is in `ExerciseSamplesView.tsx`.
 */
import { idiv, modBy, range } from "#core/basics.ts";
import { filterMap } from "#core/list.ts";
import { ActionType } from "#state/app/actionType.ts";
import type { AppAction } from "#state/app/appAction.ts";
import { type Update, updated } from "#state/app/updated.ts";
import * as ScoreEffect from "#state/effects/scoreEffects.ts";
import { exerciseIndex, findPiece, type Session } from "#state/session.ts";
import * as Exercise from "#state/sightReading/exercise.ts";
import * as ExerciseIndex from "#state/sightReading/exerciseIndex.ts";
import * as Level from "#state/sightReading/level.ts";
import * as Pattern from "#state/sightReading/pattern.ts";
import * as PatternSet from "#state/sightReading/patternSet.ts";

export type Model = Readonly<{
  level: number;
  shuffle: number;
  excerpts: ReadonlyMap<string, Excerpt>;
}>;

export type Excerpt =
  | { kind: "Building" }
  | { kind: "Built"; value: string }
  | { kind: "Failed" };

/** A pattern with the number of entries of the level that contain it and the few picked to show. */
export type PatternSamples = Readonly<{
  pattern: Pattern.Pattern;
  total: number;
  picks: readonly (readonly [string, ExerciseIndex.Entry])[];
}>;

const samplesPerPattern = 3;

export const init: Model = {
  level: Level.first,
  shuffle: 0,
  excerpts: new Map(),
};

export function update(
  session: Session,
  action: AppAction,
  model: Model,
): Update<Model> {
  switch (action.type) {
    case ActionType.EXERCISE_SAMPLES_LEVEL_CHOSEN:
      return requestExcerpts(session, { ...model, level: action.level });

    case ActionType.EXERCISE_SAMPLES_SHUFFLE_PRESSED:
      return requestExcerpts(session, { ...model, shuffle: model.shuffle + 1 });

    default:
      return updated(model);
  }
}

/** The patterns the level introduces, each with its picked entries keyed by the id of the request for their excerpt. */
export function samplesAt(
  session: Session,
  model: Model,
): readonly PatternSamples[] {
  const entries = ExerciseIndex.atLevel(model.level, exerciseIndex(session));
  return Pattern.forLevel(model.level).map((pattern) => {
    const matching = entries.filter((entry) =>
      PatternSet.member(pattern.id, entry.patterns),
    );
    return {
      pattern,
      total: matching.length,
      picks: spreadPick(model.shuffle, samplesPerPattern, matching).map(
        (entry) => [excerptKey(entry), entry] as const,
      ),
    };
  });
}

function excerptKey(entry: ExerciseIndex.Entry): string {
  return [
    "sample",
    entry.pieceId,
    String(entry.firstMeasure),
    String(entry.lastMeasure),
    JSON.stringify(entry.adaptations.map(Exercise.encodeAdaptation)),
  ].join(":");
}

/** Up to `count` items spread evenly over the list, starting at a place that depends on the shuffle count. */
export function spreadPick<T>(
  shuffle: number,
  count: number,
  items: readonly T[],
): readonly T[] {
  const size = items.length;
  if (size <= count) return items;
  // A large prime moves the start far, and differently, with each shuffle.
  const start = shuffle * 7919;
  return filterMap(
    (index) => items[index],
    range(0, count - 1).map((position) =>
      modBy(size, start + idiv(position * size, count)),
    ),
  );
}

/** Asks for the excerpts of the shown picks that have not been asked for yet. */
export function requestExcerpts(session: Session, model: Model): Update<Model> {
  const requested = samplesAt(session, model)
    .flatMap((samples) => samples.picks)
    .filter(([key]) => !model.excerpts.has(key))
    .map(([key, entry]) => [key, requestExcerpt(session, key, entry)] as const);
  const excerpts = new Map(model.excerpts);
  for (const [key, [excerpt]] of requested) excerpts.set(key, excerpt);
  return updated(
    { ...model, excerpts },
    ...requested.flatMap(([, [, effects]]) => effects),
  );
}

function requestExcerpt(
  session: Session,
  key: string,
  entry: ExerciseIndex.Entry,
): Update<Excerpt> {
  const piece = findPiece(entry.pieceId, session);
  if (piece === undefined) return updated({ kind: "Failed" });
  return updated(
    { kind: "Building" },
    ScoreEffect.buildExcerpt(key, piece, {
      firstMeasure: entry.firstMeasure,
      lastMeasure: entry.lastMeasure,
      adaptations: entry.adaptations,
      tempoBpm: entry.tempoBpm,
      layout: "OnItsOwn",
    }),
  );
}

export function onExcerptBuilt(
  key: string,
  musicXml: string,
  model: Model,
): Model {
  return settle(key, { kind: "Built", value: musicXml }, model);
}

export function onExcerptFailed(key: string, model: Model): Model {
  return settle(key, { kind: "Failed" }, model);
}

function settle(key: string, excerpt: Excerpt, model: Model): Model {
  if (!model.excerpts.has(key)) return model;
  return { ...model, excerpts: new Map(model.excerpts).set(key, excerpt) };
}
