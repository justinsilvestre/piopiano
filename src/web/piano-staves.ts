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
  const isSplitPiano =
    first.staffIds.length === 1 &&
    second?.staffIds.length === 1 &&
    second.name === first.name;
  return isSplitPiano
    ? [...first.staffIds, ...second.staffIds]
    : first.staffIds;
}
