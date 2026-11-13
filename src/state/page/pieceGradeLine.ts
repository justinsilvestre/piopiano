/** A piece's grade on its own page: the grade, and the passage much harder than the rest if there is one. */

import * as Key from "#state/score/key.ts";
import type { Measure } from "#state/score/measure.ts";
import * as Session from "#state/session.ts";
import * as Pattern from "#state/sightReading/pattern.ts";
import * as PieceGrade from "#state/sightReading/pieceGrade.ts";
import type { Reason } from "#state/sightReading/pieceGradeTable.ts";

/** The grade of the piece with the given id, such as "Grade 1", if it is known. */
export function label(
  session: Session.Session,
  pieceId: string,
): string | undefined {
  const pieceGrade = Session.pieceGrades(session).get(pieceId);
  return pieceGrade === undefined
    ? undefined
    : PieceGrade.label(pieceGrade.grade);
}

/**
 * The passage of the piece with the given id that is much harder than the rest, if there is one, as in "measures 17–24 are harder, about Grade 3, because of wide leaps."
 * Measures are named by their printed numbers once the score's measures are known.
 */
export function harderPassage(
  session: Session.Session,
  measures: readonly Measure[],
  pieceId: string,
): string | undefined {
  const harder = Session.pieceGrades(session).get(pieceId)?.harderPassage;
  return harder === undefined ? undefined : passageText(measures, harder);
}

function passageText(
  measures: readonly Measure[],
  harder: PieceGrade.HarderPassage,
): string {
  return `measures ${numberOf(measures, harder.firstMeasure)}–${numberOf(measures, harder.lastMeasure)} are harder, about ${PieceGrade.label(harder.grade)}${reasons(harder.reasons)}.`;
}

function reasons(given: readonly Reason[]): string {
  const texts: string[] = [];
  for (const reason of given) {
    const text = reasonText(reason);
    if (text !== undefined) texts.push(text);
  }
  return texts.length === 0 ? "" : `, because of ${texts.join(", ")}`;
}

function reasonText(reason: Reason): string | undefined {
  switch (reason.kind) {
    case "PatternReason":
      return Pattern.byId(reason.value)?.name.toLowerCase();
    case "FastNotes":
      return "fast notes";
    case "WideLeaps":
      return "wide leaps";
    case "LargeChords":
      return "large chords";
    case "InKey": {
      const [fifths, mode] = reason.value;
      return `the key of ${Key.name(Key.fromSignature(mode, fifths))}`;
    }
    case "UnusualTimeSignature":
      return "an unusual time signature";
    case "IrregularTuplets":
      return "long runs against the beat";
  }
}

function numberOf(measures: readonly Measure[], position: number): number {
  const measure = position <= 0 ? measures[0] : measures[position];
  return measure?.number ?? position + 1;
}
