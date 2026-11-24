/**
 * Which of the layers the benchmark measures rest on which, read from the engine's own table of which kinds of hypothesis rest on which.
 * The experts' chords are matched through chord readings and numerals, so all of those kinds count as the chord layer.
 */
import type { RestsOnTable } from "./rests-on.ts";

export type MeasuredLayer = "Key" | "Chord" | "Cadence";

const LAYER_OF_KIND: Readonly<Record<string, MeasuredLayer>> = {
  Key: "Key",
  Chord: "Chord",
  HeldChord: "Chord",
  Pedal: "Chord",
  Numeral: "Chord",
  Cadence: "Cadence",
};

/** The tables of several pieces as one: each kind with every kind it rests on in any of them. */
export function mergedRestsOn(tables: readonly RestsOnTable[]): RestsOnTable {
  const merged = new Map<string, Set<string>>();
  for (const table of tables)
    for (const [kind, grounds] of Object.entries(table))
      merged.set(kind, new Set([...(merged.get(kind) ?? []), ...grounds]));
  return Object.fromEntries(
    [...merged]
      .sort(([one], [other]) => one.localeCompare(other))
      .map(([kind, grounds]) => [kind, [...grounds].sort()]),
  );
}

/** For each measured layer, the other measured layers its kinds rest on, followed through the kinds the benchmark does not measure. */
export function layerGroundsOf(
  table: RestsOnTable,
): Readonly<Record<MeasuredLayer, readonly MeasuredLayer[]>> {
  const groundsOf = (layer: MeasuredLayer) => {
    const found = new Set<MeasuredLayer>();
    const seen = new Set<string>();
    const visit = (kind: string) => {
      for (const ground of table[kind] ?? []) {
        const measured = LAYER_OF_KIND[ground];
        if (measured !== undefined) {
          if (measured !== layer) found.add(measured);
        } else if (!seen.has(ground)) {
          seen.add(ground);
          visit(ground);
        }
      }
    };
    for (const [kind, of] of Object.entries(LAYER_OF_KIND))
      if (of === layer) visit(kind);
    return (["Key", "Chord", "Cadence"] as const).filter((each) =>
      found.has(each),
    );
  };
  return {
    Key: groundsOf("Key"),
    Chord: groundsOf("Chord"),
    Cadence: groundsOf("Cadence"),
  };
}

/** The loops among kinds: each group of kinds that rest on each other, directly or through others, and each kind that rests on its own kind. */
export function kindLoopsOf(
  table: RestsOnTable,
): readonly (readonly string[])[] {
  const reaches = (from: string, to: string) => {
    const seen = new Set<string>();
    const stack = [...(table[from] ?? [])];
    while (stack.length > 0) {
      const kind = stack.pop() as string;
      if (kind === to) return true;
      if (seen.has(kind)) continue;
      seen.add(kind);
      stack.push(...(table[kind] ?? []));
    }
    return false;
  };
  const loops: string[][] = [];
  for (const kind of Object.keys(table).sort()) {
    if (!reaches(kind, kind) || loops.some((loop) => loop.includes(kind)))
      continue;
    loops.push(
      Object.keys(table)
        .filter((other) => reaches(kind, other) && reaches(other, kind))
        .sort(),
    );
  }
  return loops;
}
