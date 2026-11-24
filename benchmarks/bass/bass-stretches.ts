/**
 * The stretches of a piece over which the experts name a chord and its bass: where two experts name the same chord with the same chord member in the bass,
 * or, with one expert, every label whose figure settles the bass.
 */
import { type Key, keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import type { ComparedSpan } from "../analysts/analyst-comparison.ts";
import type { ExpertChord } from "../references/chord-of-numeral.ts";
import type { PlacedLabel } from "../references/place-labels.ts";

/** A stretch over which the experts name one chord over one member, from 0 for the root, with the reading in words. */
export type BassStretch = Readonly<{
  onset: number;
  end: number;
  key: Key;
  chord: ExpertChord;
  inversion: number;
  reading: string;
}>;

/** The stretches over which two experts name the same chord by root and triad quality and agree on the member in the bass. */
export function sharedBassStretchesOfSpans(
  spans: readonly ComparedSpan[],
): readonly BassStretch[] {
  return spans.flatMap(({ start, end, chord, inversion, first, second }) => {
    const numerals =
      first.numeral === second.numeral
        ? first.numeral
        : `${first.numeral} / ${second.numeral}`;
    return chord && inversion === true
      ? stretchOf({ onset: start, end }, first, numerals)
      : [];
  });
}

/** Every label of one expert whose figure settles the member in the bass. */
export function sharedBassStretchesOfLabels(
  labels: readonly PlacedLabel[],
): readonly BassStretch[] {
  return labels.flatMap((label) => stretchOf(label, label, label.numeral));
}

function stretchOf(
  { onset, end }: Readonly<{ onset: number; end: number }>,
  { key, chord }: Pick<PlacedLabel, "key" | "chord">,
  numerals: string,
): readonly BassStretch[] {
  const inversion = chord?.inversion;
  if (chord === undefined || inversion === undefined) return [];
  return [
    {
      onset,
      end,
      key,
      chord,
      inversion,
      reading: `${numerals} in ${keyName(key)}`,
    },
  ];
}
