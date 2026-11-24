/**
 * Moves an analysis's measure numbers later, from a measure on, for scores whose measures the analysis does not count
 * but the benchmark does, such as a cadenza written in measures that carry no number of their own.
 */

/** From which measure numbers move, and by how many. */
export type MeasureShift = Readonly<{ shiftFrom: number; by: number }>;

/**
 * The analysis text with the measure numbers of its measure lines, copies, and `Pedal:` lines moved,
 * both where they name a measure and where they name the measure copied from.
 */
export function shiftedText(text: string, shift: MeasureShift): string {
  return text
    .split("\n")
    .map((line) =>
      /^\s*(m\d|Pedal:)/.test(line)
        ? line.replace(
            /\bm(\d+)(?:-(\d+))?/g,
            (_, first: string, last: string | undefined) =>
              `m${movedNumber(first, shift)}${last === undefined ? "" : `-${movedNumber(last, shift)}`}`,
          )
        : line,
    )
    .join("\n");
}

/** The tab-separated table with the numbers in its `mn` column moved. */
export function shiftedTable(table: string, shift: MeasureShift): string {
  const [header = "", ...rows] = table.split("\n");
  const column = header.split("\t").indexOf("mn");
  if (column < 0) return table;
  const moved = rows.map((row) => {
    const cells = row.split("\t");
    if (cells[column] === undefined || cells[column] === "") return row;
    cells[column] = movedNumber(cells[column], shift);
    return cells.join("\t");
  });
  return [header, ...moved].join("\n");
}

const movedNumber = (written: string, { shiftFrom, by }: MeasureShift) =>
  String(Number(written) >= shiftFrom ? Number(written) + by : Number(written));
