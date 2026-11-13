/**
 * A named range of measures within a piece, chosen by the user for practice.
 * The whole piece is represented as a section too, with the piece's own id, so that
 * progress can be recorded against it without a stored record.
 */
import { sort, sortBy } from "#core/compare.ts";
import * as D from "#core/decode.ts";
import type { Json } from "#core/json.ts";
import { map2, unique } from "#core/list.ts";
import type { Posix } from "#core/time.ts";
import * as Key from "#state/score/key.ts";

export type Section = Readonly<{
  id: string;
  pieceId: string;
  name: string;
  startMeasure: number;
  endMeasure: number;
  chosenKey: Key.ChosenKey | undefined;
  createdAt: Posix;
  updatedAt: Posix;
}>;

/** The section covering every measure from the score's first to its last, which may begin with a pickup numbered 0. */
export function wholePiece(
  pieceId: string,
  firstMeasure: number,
  lastMeasure: number,
): Section {
  return {
    id: pieceId,
    pieceId,
    name: "Whole piece",
    startMeasure: firstMeasure,
    endMeasure: Math.max(firstMeasure, lastMeasure),
    chosenKey: undefined,
    createdAt: 0,
    updatedAt: 0,
  };
}

export function forPiece(
  pieceId: string,
  sections: readonly Section[],
): Section[] {
  return sortBy(
    (section) => [section.startMeasure, section.endMeasure],
    sections.filter((section) => section.pieceId === pieceId),
  );
}

/** The sections whose range includes the given measure, shortest first. */
export function containing(
  measure: number,
  sections: readonly Section[],
): Section[] {
  return sortBy(
    (section) => section.endMeasure - section.startMeasure,
    sections.filter(
      (section) =>
        section.startMeasure <= measure && measure <= section.endMeasure,
    ),
  );
}

/** The name given to a section the user did not name, such as "Measures 5–12". */
export function rangeName(start: number, end: number): string {
  return start === end ? `Measure ${start}` : `Measures ${start}–${end}`;
}

/**
 * Splits an inclusive range of measures into consecutive ranges, each new one beginning at
 * one of the given measures. Measures outside the range, or at its very start, are ignored.
 */
export function divide(
  start: number,
  end: number,
  divisions: readonly number[],
): (readonly [number, number])[] {
  const starts = unique(
    sort([
      start,
      ...divisions.filter((measure) => measure > start && measure <= end),
    ]),
  );
  const ends = [...starts.slice(1).map((next) => next - 1), end];
  return map2((first, last) => [first, last] as const, starts, ends);
}

/** Encodes a section, leaving out the key the user chose when they have not chosen one. */
export function encode(section: Section): Json {
  return {
    id: section.id,
    pieceId: section.pieceId,
    name: section.name,
    startMeasure: section.startMeasure,
    endMeasure: section.endMeasure,
    createdAt: section.createdAt,
    updatedAt: section.updatedAt,
    ...chosenKeyField(section.chosenKey),
  };
}

function chosenKeyField(chosen: Key.ChosenKey | undefined): {
  [key: string]: Json;
} {
  return chosen === undefined ? {} : { chosenKey: Key.encodeChosen(chosen) };
}

/**
 * Decodes a section. A section stored before sections recorded when they were last changed is
 * taken to have been last changed when it was created.
 * A section stored before the user could choose its key, or without a choice, has no chosen key.
 */
export const decoder: D.Decoder<Section> = D.combine<Section>({
  id: D.field("id", D.string),
  pieceId: D.field("pieceId", D.string),
  name: D.field("name", D.string),
  startMeasure: D.field("startMeasure", D.int),
  endMeasure: D.field("endMeasure", D.int),
  chosenKey: D.maybe(D.field("chosenKey", Key.chosenDecoder)),
  createdAt: D.field("createdAt", D.int),
  updatedAt: D.oneOf([
    D.field("updatedAt", D.int),
    D.field("createdAt", D.int),
  ]),
});
