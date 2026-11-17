/** Reads off a way of hearing what it takes at an event: the key, the chord, and the chord's Roman numeral. */
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  segmentAt,
  takesAt,
  type WayOfHearing,
} from "#state/harmonicAnalysis/engine/wayOfHearing.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";

/** What the likeliest way of hearing takes at an event. `inversion` is the chord member in the bass where the chord's span begins. */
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
    inversion: isChord ? chord.bassMember : undefined,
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
  for (const each of hypotheses.values())
    if (
      each.kind === "Numeral" &&
      each.chordId === chordId &&
      takesAt(way, hypotheses, each.id, event)
    )
      return each.numeral.text;
  return undefined;
}
