/**
 * A development-only page that shows the score of every scale and arpeggio of a level,
 * so that the notation can be looked over and checked by end-to-end tests.
 * For each score it keeps what the score reader found, to compare with the notes the item should have.
 * The view is in `ScalesSamplesView`.
 */

import { insert } from "#core/dict.ts";
import { filterMap, map2 } from "#core/list.ts";
import { ActionType } from "#state/app/actionType.ts";
import type { AppAction } from "#state/app/appAction.ts";
import { type Update, updated } from "#state/app/updated.ts";
import type { Item } from "#state/scales/item.ts";
import * as Pitch from "#state/scales/pitch.ts";
import * as Pitches from "#state/scales/pitches.ts";
import type { Step } from "#state/score/step.ts";

export type Model = Readonly<{
  level: number;
  readings: ReadonlyMap<string, Reading>;
}>;

/**
 * What the score reader made of one item's score: the distinct sounding MIDI notes of each step that has notes, from the lowest up,
 * or the reason it failed. Steps holding only rests, which fill the last measure, are left out.
 */
export type Reading =
  | { kind: "Read"; value: readonly (readonly number[])[] }
  | { kind: "Unreadable"; value: string };

export const init: Model = { level: 0, readings: new Map() };

export function update(action: AppAction, model: Model): Update<Model> {
  switch (action.type) {
    case ActionType.SCALES_SAMPLES_LEVEL_CHOSEN:
      return updated(
        action.level === model.level
          ? model
          : { ...model, level: action.level, readings: new Map() },
      );
    case ActionType.SCALES_SAMPLES_SCORE_LOADED:
      return updated({
        ...model,
        readings: insert(
          action.itemId,
          { kind: "Read", value: filterMap(soundingNotes, action.steps) },
          model.readings,
        ),
      });
    case ActionType.SCALES_SAMPLES_SCORE_FAILED:
      return updated({
        ...model,
        readings: insert(
          action.itemId,
          { kind: "Unreadable", value: action.message },
          model.readings,
        ),
      });
    default:
      return updated(model);
  }
}

/** The distinct sounding MIDI notes of each step the item should have, both hands together, from the lowest up. */
export function soundingSteps(item: Item): number[][] {
  const { right, left } = Pitches.steps(item);
  const midis = (hand: typeof right) =>
    hand.map((step) => step.map(Pitch.midi));
  if (left.length === 0) return midis(right).map(distinct);
  if (right.length === 0) return midis(left).map(distinct);
  return map2(
    (leftMidis, rightMidis) => distinct([...leftMidis, ...rightMidis]),
    midis(left),
    midis(right),
  );
}

function soundingNotes(step: Step): number[] | undefined {
  if (step.notes.length === 0) return undefined;
  return distinct(step.notes.map((note) => note.midi));
}

function distinct(midis: readonly number[]): number[] {
  return [...new Set(midis)].sort((a, b) => a - b);
}
