/**
 * Gathering rival readings of the same notes on the chords row. A sonority is the notes sounding together over a stretch,
 * before a root is named, as Kostka, Payne & Almén use the word. Two readings read the same sonority when they hold the same pitch classes,
 * or differ by one pitch class added or left out, so that Gmaj7, G, Bm/D and Em7/B over G–B–D–F♯ are one sonority.
 */

/** A chord reading as the grouping and its wording see it. */
export type Sonority = Readonly<{
  id: string;
  label: string;
  /** The stretch of the passage it covers, in whole notes, ending no later than what has been heard. */
  start: number;
  end: number;
  pitchClasses: readonly number[];
  /** Each pitch class as the notes spell it, such as "F♯". */
  pitchNames: ReadonlyMap<number, string>;
  /** The chords of a succession, in order, or none for a single chord. */
  parts: readonly Sonority[];
}>;

/**
 * The groups of rival readings, each in the order given. Rivals belong to one group when they overlap and read the same sonority,
 * directly or through other rivals of the group, and a group reaches at least one reading heard.
 * A group has two rivals or more; a lone rival keeps its own bar, as does one that reads other notes than those heard.
 */
export function chordGroupsOf(
  heard: readonly Sonority[],
  rivals: readonly Sonority[],
): readonly (readonly Sonority[])[] {
  const all = [...heard, ...rivals];
  const roots = all.map((_, index) => index);
  const rootOf = (index: number): number => {
    while (roots[index] !== index) index = roots[index] ?? index;
    return index;
  };
  all.forEach((one, index) => {
    all.slice(0, index).forEach((other, otherIndex) => {
      if (overlaps(one, other) && isSameSonority(one, other))
        roots[rootOf(index)] = rootOf(otherIndex);
    });
  });
  const heardRoots = new Set(heard.map((_, index) => rootOf(index)));
  const groups = new Map<number, Sonority[]>();
  rivals.forEach((rival, index) => {
    const root = rootOf(heard.length + index);
    if (heardRoots.has(root))
      groups.set(root, [...(groups.get(root) ?? []), rival]);
  });
  return [...groups.values()].filter((group) => group.length > 1);
}

/** Whether two readings hold the same pitch classes, or differ by one pitch class added or left out. */
export function isSameSonority(one: Sonority, other: Sonority): boolean {
  return (
    one.pitchClasses.length > 0 &&
    other.pitchClasses.length > 0 &&
    pitchClassesDifferingIn(one, other).length <= 1
  );
}

/** The pitch classes that one reading holds and the other does not, either way round. */
export function pitchClassesDifferingIn(
  one: Sonority,
  other: Sonority,
): readonly number[] {
  const first = new Set(one.pitchClasses);
  const second = new Set(other.pitchClasses);
  return [
    ...[...first].filter((each) => !second.has(each)),
    ...[...second].filter((each) => !first.has(each)),
  ];
}

/** Whether two stretches share some time, beyond touching at an end. */
export function overlaps(
  one: Readonly<{ start: number; end: number }>,
  other: Readonly<{ start: number; end: number }>,
): boolean {
  return one.start < other.end - TOLERANCE && other.start < one.end - TOLERANCE;
}

const TOLERANCE = 1 / 1024;
