/**
 * Reads every figure of a summary's tables, so that `summary.json` carries them and two runs can be compared by a script.
 * Figures are keyed by section (its headings joined by " › "), by row (the row's leading words joined by " · "), and by column heading.
 * A cell holding several figures, as "50.0% / 25.0%", is read part by part: a heading "Offered: both / one" names them "Offered: both" and "Offered: one",
 * and a heading "Set aside, at the time / in hindsight" names them "Set aside, at the time" and "Set aside, in hindsight".
 * A count with its share, as "2 (67%)", gives the count under the heading and the share under the heading followed by ", share".
 * Percentages are read as the number shown, a dash as no figure.
 */

/** Section, then row, then figure. */
export type SummaryFigures = Record<
  string,
  Record<string, Record<string, number | null>>
>;

type Value = number | null;

export function figuresOfSummary(markdown: string): SummaryFigures {
  const figures: SummaryFigures = {};
  const headings: string[] = [];
  const lines = markdown.split("\n").filter((line) => line.trim() !== "");
  for (let at = 0; at < lines.length; at++) {
    const line = lines[at] ?? "";
    const level = /^(#{2,3}) (.*)$/.exec(line);
    if (level) {
      headings.length = (level[1]?.length ?? 2) - 2;
      headings.push(level[2] ?? "");
    } else if (line.startsWith("|") && lines[at + 1]?.startsWith("|---")) {
      const rows = tableRows(lines, at + 2);
      const section = headings.join(" › ");
      figures[section] = figures[section] ?? {};
      readTable(cellsOf(line), rows, figures[section]);
      at += rows.length + 1;
    }
  }
  return figures;
}

function tableRows(lines: readonly string[], from: number): string[][] {
  const rows: string[][] = [];
  for (let at = from; lines[at]?.startsWith("|"); at++)
    rows.push(cellsOf(lines[at] ?? ""));
  return rows;
}

const cellsOf = (line: string) =>
  line
    .slice(1, -1)
    .split("|")
    .map((cell) => cell.trim().replaceAll("**", ""));

function readTable(
  header: readonly string[],
  rows: readonly string[][],
  into: Record<string, Record<string, Value>>,
) {
  const labels = labelColumnsOf(rows);
  for (const cells of rows) {
    const name = cells.slice(0, labels).filter(Boolean).join(" · ");
    const row = into[name] ?? {};
    into[name] = row;
    cells.slice(labels).forEach((cell, index) => {
      const values = valuesOf(cell);
      if (values === undefined) return;
      namesOf(header[labels + index] ?? "", values).forEach((key, part) => {
        row[key in row ? `${key} (2)` : key] = values[part] ?? null;
      });
    });
  }
}

/** The number of leading columns that hold words in every row. */
function labelColumnsOf(rows: readonly string[][]): number {
  const width = rows[0]?.length ?? 0;
  let labels = 0;
  while (
    labels < width &&
    rows.every((cells) => valuesOf(cells[labels] ?? "") === undefined)
  )
    labels++;
  return labels;
}

/** The figures of a cell in order, a count with its share giving two, or undefined where the cell holds words. */
function valuesOf(cell: string): Value[] | undefined {
  const values: Value[] = [];
  for (const part of cell.split(" / ")) {
    const counted = /^(\d+) \((-?\d+(?:\.\d+)?)%\)$/.exec(part);
    if (part === "–") values.push(null);
    else if (/^-?\d+(\.\d+)?%?$/.test(part))
      values.push(Number(part.replace("%", "")));
    else if (counted) values.push(Number(counted[1]), Number(counted[2]));
    else return undefined;
  }
  return values;
}

/** The names of a cell's figures, given its column's heading and the figures it holds. */
function namesOf(heading: string, values: readonly Value[]): string[] {
  const parts = partsOf(heading);
  if (values.length === parts.length) return parts;
  if (values.length === 2 * parts.length)
    return parts.flatMap((part) => [part, `${part}, share`]);
  return values.map((_, index) => `${heading} [${index + 1}]`);
}

function partsOf(heading: string): string[] {
  const colon = heading.indexOf(": ");
  if (colon >= 0) {
    const prefix = heading.slice(0, colon);
    return heading
      .slice(colon + 2)
      .split(" / ")
      .map((part) => `${prefix}: ${part}`);
  }
  const [first = "", ...rest] = heading.split(" / ");
  const comma = first.lastIndexOf(", ");
  const base = comma < 0 ? undefined : first.slice(0, comma);
  return [
    first,
    ...rest.map((part) => (base === undefined ? part : `${base}, ${part}`)),
  ];
}
