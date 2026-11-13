/** A session and a long piece for tests of the harmonic analysis page. */
import { range } from "#core/basics.ts";
import { utc } from "#core/time.ts";
import { piece } from "#state/library/pieceFixtures.ts";
import { bar, measuresOf, stepsOf } from "#state/measureFixtures.ts";
import * as Midi from "#state/midi.ts";
import type { Session } from "#state/session.ts";
import * as Settings from "#state/settings.ts";

/** A piece of forty measures in 4/4, each with a C on its first beat and an E on its third. */
export const longPiece = piece("Long");

const bars = range(0, 39).map(() =>
  bar([
    [0, [60]],
    [2, [64]],
  ]),
);

export const longScore = { steps: stepsOf(bars), measures: measuresOf(bars) };

/** A session whose library holds the long piece. */
export const session: Session = {
  data: {
    pieces: [longPiece],
    builtInChoices: [],
    sections: [],
    attempts: [],
    exercises: [],
    exerciseAttempts: [],
    scaleAttempts: [],
    sightReading: undefined,
    scales: undefined,
    settings: Settings.default_,
  },
  midi: Midi.unavailable,
  now: 1000000,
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
