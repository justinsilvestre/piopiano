/** Reads off a way of hearing what it takes at an event: the key, the chord, and the chord's Roman numeral. */

import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { memberInBassAt } from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import {
  segmentAt,
  takesAt,
  type WayOfHearing,
} from "#state/harmonicAnalysis/engine/ranking/wayOfHearing.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import { numeralsOf } from "./hypothesis-index.ts";

/** What the likeliest way of hearing takes at an event. `inversion` is the chord member in the bass at the event, as the joint path heard the bass under the chord. */
export type Heard = Readonly<{
  key: Key | undefined;
  chord: Chord | undefined;
  inversion: number | undefined;
  numeral: string | undefined;
}>;

type Hypotheses = ReadonlyMap<string, Hypothesis>;

/** What the way of hearing takes at the event, or nothing where no event is given. */
export function heardAt(
  hypotheses: Hypotheses,
  way: WayOfHearing,
  event: number | undefined,
): Heard {
  const taken = (kind: "Key" | "Chord") =>
    event === undefined
      ? undefined
      : hypotheses.get(segmentAt(way, kind, event)?.id ?? "");
  const key = taken("Key");
  const chord = taken("Chord");
  const isChord = chord?.kind === "Chord";
  return {
    key: key?.kind === "Key" ? key.key : undefined,
    chord: isChord ? chord.chord : undefined,
    inversion: isChord
      ? memberInBassAt(chord, event ?? chord.start)
      : undefined,
    numeral: isChord
      ? numeralAt(hypotheses, way, chord.id, event ?? 0)
      : undefined,
  };
}

/** The Roman numeral the way of hearing takes for the chord at the event. */
function numeralAt(
  hypotheses: Hypotheses,
  way: WayOfHearing,
  chordId: string,
  event: number,
): string | undefined {
  for (const each of numeralsOf(hypotheses, chordId))
    if (takesAt(way, hypotheses, each.id, event)) return each.numeral.text;
  return undefined;
}
