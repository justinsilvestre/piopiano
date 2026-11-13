/**
 * Shared builders for the tests of the scales exercise screen.
 */

import { utc } from "#core/time.ts";
import { note, step } from "#state/fixtures.ts";
import * as Midi from "#state/midi.ts";
import type { Item } from "#state/scales/item.ts";
import type { Scales } from "#state/scales.ts";
import type { Step } from "#state/score/step.ts";
import type { Session } from "#state/session.ts";
import * as Settings from "#state/settings.ts";

export const now = 1000000;

/** A session at `now` with the given scales record and no attempts. */
export function sessionWith(scales: Scales | undefined): Session {
  return {
    data: {
      pieces: [],
      builtInChoices: [],
      sections: [],
      attempts: [],
      exercises: [],
      exerciseAttempts: [],
      scaleAttempts: [],
      sightReading: undefined,
      scales,
      settings: Settings.default_,
    },
    midi: Midi.unavailable,
    now,
    zone: utc,
    heldKeys: [],
    assistantPassword: undefined,
    assistant: new Map(),
    deviceAnalyses: new Map(),
    builtIns: [],
    collections: [],
    shippedAnalysed: new Set(),
    builtInGrades: new Map(),
    deviceGrades: new Map(),
    builtInIndex: { kind: "NotRead" },
  };
}

export const cMajor: Item = {
  shape: { kind: "Scale", value: { kind: "Major" } },
  start: { letter: "C", alteration: 0 },
  hands: { kind: "OneHand", value: "RightHand" },
  range: { kind: "Octaves", value: 1 },
};

export const gMajor: Item = {
  ...cMajor,
  start: { letter: "G", alteration: 0 },
};

/** The steps a rendered score reports: three quarter notes in the right hand. */
export const steps: readonly Step[] = [
  step(0, 0, [note("RightHand", 60)]),
  step(1, 0.25, [note("RightHand", 62)]),
  step(2, 0.5, [note("RightHand", 64)]),
];
