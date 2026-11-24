/**
 * Writes as Markdown, for the time the experts agree, how the engine parts from their reading, how soon it comes to offer it,
 * and how "offered" changes when it is counted as a user would see it.
 */

import { share, wholeNotes } from "../runs/figure-format.ts";
import type { PartingTally } from "./agreed-partings.ts";
import type { AgreedFigures, StandingTally } from "./agreed-readings.ts";
import type { LayerTimings, TimingTally } from "./offer-timing.ts";

export const PARTING_EXPLANATION =
  'Of the time during which the two experts name the same key, or the same chord, how the engine parts from their reading, most serious first. "Offered" follows what the analysis screen shows at each place: a reading is offered at an event where a live hypothesis holds it and does not fall beyond its layer\'s margin there, so a key the engine takes at the start of its span and leaves far behind later counts as offered only where it is within the margin. Dropped: offered at the time and no longer offered in hindsight. Never offered: offered neither at the time nor in hindsight. Offered, not preferred: offered in hindsight behind another reading. The fourth share is offered and preferred in hindsight; the four add up to the whole. The last column is the reverse of dropped: not offered at the time but offered in hindsight.';

export const TIMING_EXPLANATION =
  "An expert writes knowing the whole piece, so this table asks how soon the engine comes to offer the experts' reading. For each stretch during which they agree, it finds the first event after which the screen shows a hypothesis holding their reading over part of the stretch heard so far, and counts the stretch's whole time as offered by the stretch's own first event, within one beat after it (the time signature's beat), by the stretch's end, later than that, or never. The share offered at the time, from the table above, comes first.";

export const CORRECTED_EXPLANATION =
  "The tables above count a reading as offered where the screen shows a hypothesis holding it. Here two shares of the agreed time are each given as counted above, then corrected. Offered, corrected: an unlikely chord that the engine still follows through the notes heard counts as offered too. Set aside, corrected: a hypothesis that is no longer live keeps the span it had when it was last weighed, which can run on many measures past where the engine stopped following it; it now counts as set aside only at events it reached while it was live or followed, and the rest of its time counts as never opened. The last column gives the set-aside time the correction removes, in whole notes.";

const LAYERS = ["key", "chord"] as const;

type Layer = (typeof LAYERS)[number];

const layerName = (layer: Layer) => (layer === "key" ? "Key" : "Chord");

/** A table with a row for the key and one for the chord of each line. */
function layerTable<Row extends Readonly<{ name: string }>>(
  header: readonly string[],
  rows: readonly Row[],
  cellsOf: (row: Row, layer: Layer) => readonly string[],
): string {
  return [
    `| ${["", "Layer", ...header].join(" | ")} |`,
    `|${"---|".repeat(header.length + 2)}`,
    ...rows.flatMap((row) =>
      LAYERS.map(
        (layer) =>
          `| ${[row.name, layerName(layer), ...cellsOf(row, layer)].join(" | ")} |`,
      ),
    ),
  ].join("\n");
}

export function partingTable(
  rows: readonly Readonly<{ name: string; figures: AgreedFigures }>[],
): string {
  return layerTable(
    [
      "Whole notes",
      "Dropped",
      "Never offered",
      "Offered, not preferred",
      "Offered and preferred",
      "Offered in hindsight only",
    ],
    rows,
    ({ figures }, layer) => partingCells(figures.partings[layer]),
  );
}

function partingCells(tally: PartingTally): readonly string[] {
  return [
    wholeNotes(tally.time),
    ...[
      tally.Dropped,
      tally.NeverOffered,
      tally.NotPreferred,
      tally.Preferred,
      tally.OfferedOnlyInHindsight,
    ].map((part) => share(part, tally.time)),
  ];
}

export function timingTable(
  rows: readonly Readonly<{
    name: string;
    figures: AgreedFigures;
    timings: LayerTimings;
  }>[],
): string {
  return layerTable(
    [
      "Whole notes",
      "Offered at the time",
      "By the stretch's first event",
      "Within a beat after it",
      "By the stretch's end",
      "Later",
      "Never",
    ],
    rows,
    ({ figures, timings }, layer) =>
      timingCells(figures.atTheTime[layer], timings[layer]),
  );
}

function timingCells(
  atTheTime: StandingTally,
  tally: TimingTally,
): readonly string[] {
  return [
    wholeNotes(tally.time),
    share(offered(atTheTime), atTheTime.time),
    ...[
      tally.ByFirstEvent,
      tally.WithinBeat,
      tally.ByEnd,
      tally.Later,
      tally.Never,
    ].map((part) => share(part, tally.time)),
  ];
}

export function correctedTable(
  rows: readonly Readonly<{
    name: string;
    figures: AgreedFigures;
    followed: AgreedFigures;
  }>[],
): string {
  return layerTable(
    [
      "Offered at the time: as held / corrected",
      "Offered in hindsight: as held / corrected",
      "Set aside at the time: as held / corrected",
      "Set aside in hindsight: as held / corrected",
      "Set aside removed (whole notes): at the time / in hindsight",
    ],
    rows,
    ({ figures, followed }, layer) => {
      const pair = (
        moment: "atTheTime" | "hindsight",
        part: (tally: StandingTally) => number,
      ) => {
        const held = figures[moment][layer];
        const corrected = followed[moment][layer];
        return `${share(part(held), held.time)} / ${share(part(corrected), corrected.time)}`;
      };
      const removed = (moment: "atTheTime" | "hindsight") =>
        wholeNotes(
          figures[moment][layer].SetAside - followed[moment][layer].SetAside,
        );
      return [
        pair("atTheTime", offered),
        pair("hindsight", offered),
        pair("atTheTime", (tally) => tally.SetAside),
        pair("hindsight", (tally) => tally.SetAside),
        `${removed("atTheTime")} / ${removed("hindsight")}`,
      ];
    },
  );
}

const offered = (tally: StandingTally) => tally.Preferred + tally.RankedBehind;
