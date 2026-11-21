import type { Hand } from "#state/score/hand.ts";

/** An instrument of the score, by its name and the ids of its staves from top to bottom. */
export type InstrumentStaves = { name: string; staffIds: number[] };

/**
 * Which parts of a score are read as the piano's.
 * `PianoOnly` finds the piano in a score that may hold other instruments.
 * `EveryPart` takes all the parts, for a score known to be keyboard music throughout, however its hands are divided among parts.
 */
export type PianoParts = "PianoOnly" | "EveryPart";

/**
 * The ids of the staves each hand plays, from top to bottom.
 * Of the piano alone, the first staff is the right hand's and the others the left's.
 * Of every part, the upper half of the staves is the right hand's and the rest the left's, so that the right hand
 * of a piano written as two parts, or the first player of a piece for four hands, is the right hand.
 */
export function staffIdsByHand(
  instruments: InstrumentStaves[],
  parts: PianoParts,
): Record<Hand, number[]> {
  const ids =
    parts === "EveryPart"
      ? instruments.flatMap((instrument) => instrument.staffIds)
      : pianoStaffIds(instruments);
  const rightCount =
    parts === "EveryPart" ? Math.max(1, Math.floor(ids.length / 2)) : 1;
  return {
    RightHand: ids.slice(0, rightCount),
    LeftHand: ids.slice(rightCount),
  };
}

/**
 * The ids of the staves a pianist plays, from top to bottom; the first is the right hand's.
 * These are the first instrument's staves, or, when the piano is written as two single-staff parts
 * with the same name, the staves of both parts.
 */
export function pianoStaffIds(instruments: InstrumentStaves[]): number[] {
  const [first, second] = instruments;
  if (!first) return [];
  return second && isSplitPiano(first, second)
    ? [...first.staffIds, ...second.staffIds]
    : first.staffIds;
}

/** Tells whether two instruments are the hands of one piano written as two single-staff parts with the same name. */
export function isSplitPiano(
  first: InstrumentStaves,
  second: InstrumentStaves,
): boolean {
  return (
    first.staffIds.length === 1 &&
    second.staffIds.length === 1 &&
    second.name === first.name
  );
}
