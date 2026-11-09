/**
 * Reads where expert annotators mark the start of each phrase in a piece of a DCML corpus.
 * The corpora list each measure in a `measures` table and the annotations in a `harmonies` table,
 * both as tab-separated text, with measures counted by position from 1 in the `mc` column.
 */

type Row = Record<string, string>;

/** Parses a tab-separated table with a header line into one record per line. */
export function parseTable(text: string): Row[] {
  const [header, ...lines] = text.trimEnd().split("\n");
  const names = (header ?? "").split("\t");
  return lines.map((line) => {
    const cells = line.split("\t");
    return Object.fromEntries(names.map((name, i) => [name, cells[i] ?? ""]));
  });
}

/**
 * The positions, counted from 0, of the measures where an annotated phrase begins, leaving out the first measure.
 * A phrase that begins in the second half of a measure, as after a pickup, counts as beginning in the next measure,
 * since sections are made of whole measures.
 */
export function phraseStarts(measures: Row[], harmonies: Row[]): number[] {
  const lengths = new Map(
    measures.map((row) => [Number(row.mc), fraction(row.act_dur)]),
  );
  const starts = new Set<number>();
  for (const row of harmonies) {
    if (!row.phraseend?.includes("{")) continue;
    const measure = Number(row.mc);
    const late =
      fraction(row.mc_onset) >= (lengths.get(measure) ?? Number.NaN) / 2;
    starts.add(late ? measure + 1 : measure);
  }
  return [...starts]
    .filter((start) => start > 1 && start <= measures.length)
    .map((start) => start - 1)
    .sort((a, b) => a - b);
}

/** Reads a number written as a fraction such as "3/4", or as a whole number. */
export function fraction(text: string | undefined): number {
  if (!text) return 0;
  const [numerator, denominator] = text.split("/").map(Number);
  return (numerator ?? 0) / (denominator ?? 1);
}
