/**
 * Weighs, as Markdown, what a change to the engine gained against what it lost among the readings two experts share,
 * in places and in whole notes, against the bar a change must clear to be kept: gains at least three times its losses in both.
 * Each loss is listed with the first check of where it arose, which the person judging the change traces further.
 */
import type { Run } from "../runs/summary-piece.ts";
import {
  layerGroundsOf,
  type MeasuredLayer,
  mergedRestsOn,
} from "./layer-grounds.ts";
import { groundsOf } from "./loss-grounds.ts";
import { groundsWords } from "./place-change-lines.ts";
import { type PlaceChange, placeChangesOf } from "./place-changes.ts";
import { CHANGE_WORDS, type Change } from "./reading-change.ts";

/** How many times the losses the gains must be, in places and in whole notes, for a change to be kept (Justin, 2026-11-21; a choice). */
export const KEEP_BAR = 3;

const GAINS = ["Gained", "Strengthened", "OfferedAtTheTimeOnly"] as const;
const LOSSES = ["Lost", "Weakened"] as const;

type Tally = Readonly<{ places: number; wholeNotes: number }>;

export function verdictSection(
  title: string,
  runs: Readonly<{ before: Run; after: Run }>,
  worksOn: MeasuredLayer,
): string {
  const places = placeChangesOf(runs.before.pieces, runs.after.pieces);
  const shared = places.filter((each) => each.isShared);
  const gains = tallyOf(shared, GAINS);
  const losses = tallyOf(shared, LOSSES);
  const lost = shared.filter((each) => isOneOf(each.change, LOSSES));
  return [
    `## ${title}`,
    tallyTable(shared, gains, losses),
    verdictLine(gains, losses),
    otherLines(places),
    ...(lost.length === 0
      ? []
      : [
          `### Losses, each to be traced to its cause\n\n${lost.map((each) => lossLine(each, places, runs, worksOn)).join("\n")}`,
        ]),
  ].join("\n\n");
}

function tallyTable(
  shared: readonly PlaceChange[],
  gains: Tally,
  losses: Tally,
): string {
  const row = (name: string, tally: Tally) =>
    `| ${name} | ${tally.places} | ${round(tally.wholeNotes)} |`;
  return [
    "| Shared readings | Places | Whole notes |",
    "|---|---|---|",
    ...[...GAINS, ...LOSSES].map((change) =>
      row(CHANGE_WORDS[change], tallyOf(shared, [change])),
    ),
    row("**Gains**", gains),
    row("**Losses**", losses),
    `| **Gains ÷ losses** (bar ${KEEP_BAR}×) | ${ratioWords(gains.places, losses.places)} | ${ratioWords(gains.wholeNotes, losses.wholeNotes)} |`,
  ].join("\n");
}

/** Whether the gains clear the bar; a change whose gains do not is too close to call or a trade, once its losses are traced. */
export function verdictLine(gains: Tally, losses: Tally): string {
  if (losses.places === 0)
    return gains.places === 0
      ? "**No shared reading changed.**"
      : "**Gains only:** no shared reading was lost or weakened.";
  const clears = (gained: number, lost: number) =>
    lost === 0 || gained >= KEEP_BAR * lost;
  const isClear =
    clears(gains.places, losses.places) &&
    clears(gains.wholeNotes, losses.wholeNotes);
  return isClear
    ? `**The gains clear the ${KEEP_BAR}× bar** in places and in whole notes, once each loss below has a cause.`
    : `**The gains do not clear the ${KEEP_BAR}× bar** in places and in whole notes: once each loss below has a cause, the change is too close to call, or a trade.`;
}

/** The changes not weighed: those at the time only that are not gains, and those of readings one expert gives. */
function otherLines(places: readonly PlaceChange[]): string {
  const noLonger = tallyOf(
    places.filter((each) => each.isShared),
    ["NoLongerOfferedAtTheTime"],
  );
  const single = places.filter((each) => !each.isShared);
  const better = tallyOf(single, GAINS);
  const worse = tallyOf(single, LOSSES);
  return [
    `- Shared readings no longer offered at the time (not weighed): ${tallyWords(noLonger)}.`,
    `- Readings of one expert, and cadences one expert gives: gains ${tallyWords(better)}; losses ${tallyWords(worse)}.`,
  ].join("\n");
}

function lossLine(
  place: PlaceChange,
  places: readonly PlaceChange[],
  runs: Readonly<{ before: Run; after: Run }>,
  worksOn: MeasuredLayer,
): string {
  const tables = [...runs.before.pieces, ...runs.after.pieces].flatMap(
    (each) => (each.restsOn === undefined ? [] : [each.restsOn]),
  );
  const layers =
    tables.length === 0 ? undefined : layerGroundsOf(mergedRestsOn(tables));
  const length =
    place.length === undefined ? "" : `, ${round(place.length)} wn`;
  const layer =
    place.layer === worksOn ? "the layer the change works on" : "another layer";
  return `- **${place.piece}**, ${place.layer.toLowerCase()}, ${place.where}${length}: the experts' ${place.reading}, ${CHANGE_WORDS[place.change].toLowerCase()}, in ${layer}. ${groundsWords(groundsOf(place, places, layers))}`;
}

function tallyOf(
  places: readonly PlaceChange[],
  changes: readonly Change[],
): Tally {
  const these = places.filter((each) => isOneOf(each.change, changes));
  return {
    places: these.length,
    wholeNotes: these.reduce((sum, each) => sum + (each.length ?? 0), 0),
  };
}

const isOneOf = (change: Change, changes: readonly Change[]) =>
  changes.includes(change);

const tallyWords = (tally: Tally) =>
  `${tally.places} places, ${round(tally.wholeNotes)} wn`;

function ratioWords(gained: number, lost: number): string {
  if (lost === 0) return gained === 0 ? "–" : "no losses";
  const ratio = gained / lost;
  return `${Number(ratio.toFixed(1))}× (${ratio >= KEEP_BAR ? "clears" : "short"})`;
}

const round = (wholeNotes: number) => Number(wholeNotes.toFixed(2));
