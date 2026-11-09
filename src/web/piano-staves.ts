/** An instrument of the score, by its name and the ids of its staves from top to bottom. */
export type InstrumentStaves = { name: string; staffIds: number[] };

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
