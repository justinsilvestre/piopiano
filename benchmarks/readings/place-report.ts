/** Writes as Markdown, for each group of pieces, how many places the engine parts from the experts' shared reading in, and how that varies from piece to piece. */

import { share, wholeNotes } from "../runs/figure-format.ts";
import type { Parted } from "./agreed-partings.ts";
import type { PartingSpread } from "./parting-spread.ts";

/** One row: a group, a layer, a parting, and the parting's spread over the group's pieces. */
export type PlaceRow = Readonly<{
  name: string;
  layer: "Key" | "Chord";
  parting: Parted;
  spread: PartingSpread;
}>;

const PARTING_NAMES: Record<Parted, string> = {
  Dropped: "Dropped",
  NeverOffered: "Never offered",
  NotPreferred: "Offered, not preferred",
};

/** Says in sentences what the table's figures are, naming the piece that contributes the most only where the table does. */
export function placesExplanation(namesPieces: boolean): string {
  return [
    "The partings of the table above, counted by place and by piece. A place is an unbroken stretch of a piece in one parting, so that a share made of one long passage can be told from one made of many short ones.",
    ...(namesPieces ? ["Each piece's report lists its places."] : []),
    "Whole notes in it and share: the parting's time, and its share of the time the experts agree. Places: how many such stretches there are. Pieces: how many pieces have any time in the parting, out of those where the experts agree on that layer at all. Per piece: the lowest and highest share among those pieces, each of the piece's own agreed time.",
    ...(namesPieces
      ? [
          "Most from one piece: the piece with the most time in the parting, and the share of the parting's time that comes from it.",
        ]
      : []),
  ].join(" ");
}

export function placesTable(
  rows: readonly PlaceRow[],
  namesPieces: boolean,
): string {
  const header = [
    "",
    "Layer",
    "Parting",
    "Whole notes in it",
    "Share",
    "Places",
    "Pieces: with any / in all",
    "Per piece: lowest / highest",
    ...(namesPieces ? ["Most from one piece"] : []),
  ];
  return [
    `| ${header.join(" | ")} |`,
    `|${"---|".repeat(header.length)}`,
    ...rows.map((row) => `| ${cellsOf(row, namesPieces).join(" | ")} |`),
  ].join("\n");
}

function cellsOf(
  { name, layer, parting, spread }: PlaceRow,
  namesPieces: boolean,
): readonly string[] {
  return [
    name,
    layer,
    PARTING_NAMES[parting],
    wholeNotes(spread.part),
    share(spread.part, spread.time),
    String(spread.places),
    `${spread.piecesWithAny} / ${spread.pieces}`,
    `${fraction(spread.lowest)} / ${fraction(spread.highest)}`,
    ...(namesPieces ? [mostWords(spread.most)] : []),
  ];
}

const fraction = (value: number | undefined) =>
  value === undefined ? "–" : share(value, 1);

const mostWords = (most: PartingSpread["most"]) =>
  most === undefined ? "none" : `${most.name}, ${share(most.part, 1)}`;
