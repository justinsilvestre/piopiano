import type { Attempt, Kind } from "#state/scales/attempt.ts";
import type { Item } from "#state/scales/item.ts";
import * as ItemModule from "#state/scales/item.ts";
import type { Letter } from "#state/score/key.ts";

/** An attempt of the given item and kind, started at the given millisecond, with the given notes score and a timing score of 1. */
export function attempt(
  kind: Kind,
  item: Item,
  millis: number,
  notes: number,
): Attempt {
  return {
    id: String(millis),
    itemId: ItemModule.id(item),
    kind,
    level: 1,
    notes,
    timing: 1,
    flow: 1,
    tempoBpm: 66,
    startedAt: millis,
    durationMs: 10000,
  };
}

function scaleStartingOn(letter: Letter): Item {
  return {
    shape: { kind: "Scale", value: { kind: "Major" } },
    start: { letter, alteration: 0 },
    hands: { kind: "OneHand", value: "RightHand" },
    range: { kind: "Octaves", value: 1 },
  };
}

export const scaleC = scaleStartingOn("C");

export const scaleD = scaleStartingOn("D");

export const scaleE = scaleStartingOn("E");

export const scaleF = scaleStartingOn("F");

export const arpeggio: Item = {
  ...scaleC,
  shape: {
    kind: "Arpeggio",
    tonality: { kind: "Major" },
    inversion: "RootPosition",
  },
};

export const chromatic: Item = { ...scaleC, shape: { kind: "Chromatic" } };
