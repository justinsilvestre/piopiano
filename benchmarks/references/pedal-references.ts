/**
 * The pedal points experts mark in a piece: a note held, usually in the bass, while the harmony changes above it.
 * RomanText analyses mark one on its own line, as "Pedal: F m8 b1 m8 b4", from its first beat through its last.
 * DCML's annotators give the pedal's numeral in the local key in the `pedal` column of every label inside it,
 * and bracket the labels it spans with `[` on the first and `]` on the last.
 */
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import { chordOfNumeral } from "./chord-of-numeral.ts";
import { fraction, parseTable } from "./phrase-starts.ts";
import type { MeasureSpan } from "./place-labels.ts";

/** A pedal point an expert marks: the pitch class held (0 = C), and where it begins and ends, in whole notes from the start of the passage. */
export type MarkedPedal = Readonly<{
  pitchClass: number;
  start: number;
  end: number;
  /** The measure the pedal begins in, as the expert numbers it. */
  measure: number;
}>;

const PEDAL =
  /^Pedal:\s*([A-Ga-g])([#b-]*)\s+m(\d+)(?:\s+b(\d+(?:\.\d+)?))?(?:\s+m(\d+))?(?:\s+b(\d+(?:\.\d+)?))?/;

/**
 * The pedals of a RomanText analysis, in order. A pedal without a start beat begins on beat 1.
 * It lasts through its end beat, or through its whole end measure where no end beat is given.
 */
export function romanTextPedalsOf(
  text: string,
  score: Readonly<{
    spans: ReadonlyMap<number, MeasureSpan>;
    beatLengthAt: (measure: number) => number;
  }>,
): readonly MarkedPedal[] {
  return text.split(/\r?\n/).flatMap((line) => {
    const [, letter = "", accidentals = "", from = "", startBeat, to, endBeat] =
      PEDAL.exec(line.trim()) ?? [];
    const measure = Number(from);
    const startSpan = score.spans.get(measure);
    const endMeasure = to === undefined ? measure : Number(to);
    const endSpan = score.spans.get(endMeasure);
    if (letter === "" || startSpan === undefined || endSpan === undefined)
      return [];
    const beatAt = (span: MeasureSpan, beat: string, at: number) =>
      span.start + (Number(beat) - 1) * score.beatLengthAt(at);
    const end =
      endBeat === undefined
        ? endSpan.start + endSpan.length
        : beatAt(endSpan, endBeat, endMeasure) + score.beatLengthAt(endMeasure);
    return [
      {
        pitchClass: pitchClassOf(spellingOf(letter, accidentals)),
        start: beatAt(startSpan, startBeat ?? "1", measure),
        end,
        measure,
      },
    ];
  });
}

const spellingOf = (letter: string, accidentals: string) => ({
  letter: letter.toUpperCase(),
  alter: [...accidentals].reduce(
    (sum, sign) => sum + (sign === "#" ? 1 : -1),
    0,
  ),
});

type Row = Readonly<Record<string, string>>;

/**
 * The pedals of a DCML harmonies table, in order. A pedal runs from its first label to the next label outside it,
 * or to the end of its last measure. Of a measure written with several endings, the last ending's labels are read.
 */
export function dcmlPedalsOf(
  table: string,
  spans: ReadonlyMap<number, MeasureSpan>,
): readonly MarkedPedal[] {
  const rows = lastEndingsOf(parseTable(table));
  const pedals: MarkedPedal[] = [];
  let first = 0;
  while (first < rows.length) {
    const row = rows[first];
    if (row?.pedal === "") first += 1;
    else {
      const next = endOfPedal(rows, first);
      const pedal = row && pedalOf(row, rows[next - 1], rows[next], spans);
      if (pedal !== undefined) pedals.push(pedal);
      first = next;
    }
  }
  return pedals;
}

function lastEndingsOf(rows: readonly Row[]): readonly Row[] {
  const lastColumn = new Map<string, number>();
  for (const row of rows)
    lastColumn.set(
      row.mn ?? "",
      Math.max(lastColumn.get(row.mn ?? "") ?? 0, Number(row.mc)),
    );
  return rows.filter((row) => lastColumn.get(row.mn ?? "") === Number(row.mc));
}

/** The index of the first row after the pedal that begins at `first`: a row without a pedal, a row that opens another, or the row after a `]`. */
function endOfPedal(rows: readonly Row[], first: number): number {
  let next = first;
  while (!rows[next]?.label?.includes("]")) {
    next += 1;
    const row = rows[next];
    if (row === undefined || row.pedal === "" || row.label?.includes("["))
      return next;
  }
  return next + 1;
}

function pedalOf(
  first: Row,
  last: Row | undefined,
  after: Row | undefined,
  spans: ReadonlyMap<number, MeasureSpan>,
): MarkedPedal | undefined {
  const measure = Number(first.mn);
  const lastSpan = spans.get(Number(last?.mn));
  const start = onsetOf(first, spans);
  const end =
    after === undefined
      ? lastSpan && lastSpan.start + lastSpan.length
      : onsetOf(after, spans);
  const root = chordOfNumeral(first.pedal ?? "", localKeyOf(first))?.root;
  if (start === undefined || end === undefined || root === undefined)
    return undefined;
  return { pitchClass: pitchClassOf(root), start, end, measure };
}

function onsetOf(
  row: Row,
  spans: ReadonlyMap<number, MeasureSpan>,
): number | undefined {
  const span = spans.get(Number(row.mn));
  return span && span.start + fraction(row.mn_onset);
}

/** The local key, which DCML gives as a numeral in the global key; a numeral's case gives its key's mode, as the global key's case gives its own. */
function localKeyOf(row: Row): Key {
  const [, letter = "C", accidentals = ""] =
    /^([A-Ga-g])([#b]*)$/.exec(row.globalkey ?? "") ?? [];
  const global: Key = {
    tonic: spellingOf(letter, accidentals),
    mode: letter === letter.toLowerCase() ? "Minor" : "Major",
  };
  const local = row.localkey ?? "";
  if (local === "") return global;
  const tonic = chordOfNumeral(local, global)?.root ?? global.tonic;
  const own = local.split("/")[0] ?? "";
  return { tonic, mode: /[IV]/.test(own) ? "Major" : "Minor" };
}
