/**
 * The summary's sections on what the engine offers beyond whether the experts' reading is among its readings: how it parts from the experts
 * where they agree, how soon it offers their reading, "offered" counted as a user would see it, readings per moment, and music left without a chord.
 */
import { summedAgreedFigures } from "./agreed-readings.ts";
import { summedMusicBlanks } from "./moment-readings.ts";
import {
  BLANK_EXPLANATION,
  blankTable,
  MOMENT_EXPLANATION,
  momentTable,
} from "./moment-report.ts";
import { summedMomentFigures } from "./moments-by-agreement.ts";
import { summedTimings } from "./offer-timing.ts";
import {
  CORRECTED_EXPLANATION,
  correctedTable,
  PARTING_EXPLANATION,
  partingTable,
  TIMING_EXPLANATION,
  timingTable,
} from "./offering-report.ts";
import type { Group } from "./summary-sections.ts";

export function agreedSections(groups: readonly Group[]): readonly string[] {
  const rows = groups.map(offeringRowOf);
  return [
    "### Where the experts agree, how the engine parts from their reading",
    PARTING_EXPLANATION,
    partingTable(rows),
    "### How soon the experts' reading is offered",
    TIMING_EXPLANATION,
    timingTable(rows),
    "### Offered as a user would see it",
    CORRECTED_EXPLANATION,
    correctedTable(rows),
  ];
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
