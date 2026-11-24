/**
 * The summary's sections on what the engine offers beyond whether the experts' reading is among its readings: how it parts from the experts
 * where they agree and in how many places, how soon it offers their reading, "offered" counted as a user would see it, readings per moment, and music left without a chord.
 */

import { summedBassPartingFigures } from "../bass/bass-parting-figures.ts";
import {
  BASS_PARTING_EXPLANATION,
  bassPartingTable,
} from "../bass/bass-parting-summary.ts";
import { PARTED } from "../readings/agreed-partings.ts";
import { summedAgreedFigures } from "../readings/agreed-readings.ts";
import { summedMusicBlanks } from "../readings/moment-readings.ts";
import {
  BLANK_EXPLANATION,
  blankTable,
  MOMENT_EXPLANATION,
  momentTable,
} from "../readings/moment-report.ts";
import { summedMomentFigures } from "../readings/moments-by-agreement.ts";
import {
  NEVER_OFFERED_SPLIT_EXPLANATION,
  neverOfferedSplitTable,
} from "../readings/never-offered-report.ts";
import { summedSplits } from "../readings/never-offered-split.ts";
import { summedTimings } from "../readings/offer-timing.ts";
import {
  CORRECTED_EXPLANATION,
  correctedTable,
  PARTING_EXPLANATION,
  partingTable,
  TIMING_EXPLANATION,
  timingTable,
} from "../readings/offering-report.ts";
import { partingSpreadOf } from "../readings/parting-spread.ts";
import {
  type PlaceRow,
  placesExplanation,
  placesTable,
} from "../readings/place-report.ts";
import type { Group } from "./summary-sections.ts";

/** Whether the summary counts places by piece, and whether it may name the piece contributing the most. */
export type PlaceTable = "withPieceNames" | "withoutPieceNames" | "none";

export function agreedSections(
  groups: readonly Group[],
  placeTable: PlaceTable,
): readonly string[] {
  const rows = groups.map(offeringRowOf);
  return [
    "### Where the experts agree, how the engine parts from their reading",
    PARTING_EXPLANATION,
    partingTable(rows),
    "### Where the experts agree, the chord time never offered, by whether their chord is offered nearby",
    NEVER_OFFERED_SPLIT_EXPLANATION,
    neverOfferedSplitTable(
      groups.map((group) => ({
        name: markedName(group),
        split: summedSplits(group.pieces.map((piece) => piece.neverOffered)),
      })),
    ),
    ...placeSections(groups, placeTable),
    ...bassPartingSections(groups, placeTable),
    "### How soon the experts' reading is offered",
    TIMING_EXPLANATION,
    timingTable(rows),
    "### Offered as a user would see it",
    CORRECTED_EXPLANATION,
    correctedTable(rows),
  ];
}

function placeSections(
  groups: readonly Group[],
  placeTable: PlaceTable,
): readonly string[] {
  if (placeTable === "none") return [];
  const namesPieces = placeTable === "withPieceNames";
  return [
    "### Where the experts agree, the places where the engine parts from their reading",
    placesExplanation(namesPieces),
    placesTable(groups.flatMap(placeRowsOf), namesPieces),
  ];
}

function bassPartingSections(
  groups: readonly Group[],
  placeTable: PlaceTable,
): readonly string[] {
  if (placeTable === "none") return [];
  return [
    "### Where the experts name a chord and its bass, the places where the engine prefers their chord over another bass",
    BASS_PARTING_EXPLANATION,
    bassPartingTable(
      groups.map((group) => ({
        name: markedName(group),
        figures: summedBassPartingFigures(
          group.pieces.map((piece) => piece.bassPartings),
        ),
      })),
    ),
  ];
}

function placeRowsOf(group: Group): readonly PlaceRow[] {
  const name = markedName(group);
  return (["Key", "Chord"] as const).flatMap((layer) => {
    const tallies = group.pieces.map((piece) => ({
      name: piece.name,
      tally: piece.agreed.partings[layer === "Key" ? "key" : "chord"],
    }));
    return PARTED.map((parting) => ({
      name,
      layer,
      parting,
      spread: partingSpreadOf(tallies, parting),
    }));
  });
}

export function momentSections(groups: readonly Group[]): readonly string[] {
  const rows = groups.map(offeringRowOf);
  return [
    "### Readings offered per moment, where the experts agree and where they differ",
    MOMENT_EXPLANATION,
    momentTable(rows),
    "### Music left without a chord",
    BLANK_EXPLANATION,
    blankTable(rows),
  ];
}

function offeringRowOf(group: Group) {
  const { pieces } = group;
  return {
    name: markedName(group),
    figures: summedAgreedFigures(pieces.map((piece) => piece.agreed)),
    followed: summedAgreedFigures(pieces.map((piece) => piece.followed)),
    timings: {
      key: summedTimings(pieces.map((piece) => piece.timings.key)),
      chord: summedTimings(pieces.map((piece) => piece.timings.chord)),
    },
    moments: summedMomentFigures(pieces.map((piece) => piece.moments)),
    blanks: summedMusicBlanks(pieces.map((piece) => piece.blanks)),
  };
}

/** The group's name, marked where its pieces have one expert, whose own readings then stand in for the experts' shared ones. */
export function markedName({ name, pieces }: Group): string {
  const isOneExpert = pieces.every((piece) => piece.experts.length < 2);
  return isOneExpert ? `${name} (the expert's own readings)` : name;
}
