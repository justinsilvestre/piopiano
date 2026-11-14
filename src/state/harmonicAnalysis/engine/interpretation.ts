/**
 * An interpretation: one complete, consistent account of the passage heard so far.
 * It divides the passage into harmonic spans, gives each span a chord and a key, and says where phrases close with a cadence.
 * The role of every note, the Roman numerals, and the key regions follow from these choices.
 */
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";

/** A harmonic span, from the event at which it starts until the next span starts. */
export type Segment = Readonly<{ start: number; chord: Chord; key: Key }>;

export type CadenceKind = "Authentic" | "Half";

/** A phrase that closes with a cadence on the harmony of the span that starts at `goalStart`, heard as a cadence at the event `arrival`. */
export type CadenceChoice = Readonly<{
  goalStart: number;
  arrival: number;
  kind: CadenceKind;
}>;

export type Interpretation = Readonly<{
  segments: readonly Segment[];
  cadences: readonly CadenceChoice[];
}>;

export const empty: Interpretation = { segments: [], cadences: [] };
