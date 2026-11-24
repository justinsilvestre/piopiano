/** The sections of the place-by-place report that follow its lists: what rests on what, the conditions lost cadences fail, and what the summaries leave out. */

import type { Run, SummaryPiece } from "../runs/summary-piece.ts";
import {
  kindLoopsOf,
  type layerGroundsOf,
  type mergedRestsOn,
} from "./layer-grounds.ts";
import type { PlaceChange } from "./place-changes.ts";

/** The merged table of which kinds rest on which, the measured layers' grounds, the kinds that rest on each other, and those that rest on their own kind. */
export function restsOnSection(
  table: ReturnType<typeof mergedRestsOn> | undefined,
  pieces: number,
  layers: ReturnType<typeof layerGroundsOf> | undefined,
): string {
  if (table === undefined || layers === undefined)
    return "## What the readings rest on\n\nNeither summary records it (`restsOn`), so no place's grounds can be given.";
  const rows = Object.entries(table).map(
    ([kind, grounds]) => `| ${kind} | ${grounds.join(", ") || "–"} |`,
  );
  const loops = kindLoopsOf(table);
  const named = (these: typeof loops) =>
    these.length === 0
      ? "none"
      : these.map((loop) => loop.join(" ↔ ")).join("; ");
  const measured = Object.entries(layers).map(
    ([layer, grounds]) =>
      `${layer} → ${grounds.join(", ") || "nothing measured"}`,
  );
  return [
    "## What the readings rest on",
    `Which kinds of hypothesis rest on which, merged over the last snapshot of each piece in each run that records it (${pieces} in all):`,
    ["| Kind | Rests on |", "|---|---|", ...rows].join("\n"),
    `**The measured layers**, followed through the kinds not measured: ${measured.join("; ")}.`,
    `**Kinds that rest on each other:** ${named(loops.filter((loop) => loop.length > 1))}.`,
    `**Kinds that rest on their own kind:** ${named(loops.filter((loop) => loop.length === 1))}.`,
  ].join("\n\n");
}

/** How many lost cadence places fail each condition of their definition after, shared and in all. */
export function unmetSection(places: readonly PlaceChange[]): string {
  const lost = places.filter(
    (each) => each.layer === "Cadence" && each.change === "Lost",
  );
  const count = (condition: string, isSharedOnly: boolean) =>
    lost.filter(
      (each) =>
        each.unmet.includes(condition) && (each.isShared || !isSharedOnly),
    ).length;
  const rows = [...new Set(lost.flatMap((each) => each.unmet))]
    .sort((one, other) => count(other, false) - count(one, false))
    .map(
      (condition) =>
        `| ${condition} | ${count(condition, true)} | ${count(condition, false)} |`,
    );
  const without = lost.filter((each) => each.unmet.length === 0).length;
  return [
    "## Conditions the lost cadences fail",
    `${lost.length} cadence places lost, ${without} of them with no unmet condition recorded (a summary that predates the record, or no set-aside cadence of the family at the place).`,
    ...(rows.length === 0
      ? []
      : [
          [
            "| Condition | Shared cadences | All cadences |",
            "|---|---|---|",
            ...rows,
          ].join("\n"),
        ]),
  ].join("\n\n");
}

/** What the report cannot give from these summaries, and why. */
export function gapsSection(before: Run, after: Run): string {
  const lacks = (run: Run, field: keyof SummaryPiece) =>
    run.pieces.some((each) => each[field] === undefined);
  const lacksCadence = (run: Run, field: "onset" | "unmet") =>
    run.pieces.some((each) =>
      each.cadences.references.some((cadence) => cadence[field] === undefined),
    );
  const gaps = [
    lacks(before, "restsOn") && lacks(after, "restsOn")
      ? "**No place's grounds**: neither summary records which kinds rest on which (`restsOn`)."
      : [],
    lacksCadence(after, "onset")
      ? "**No cadence's grounds**: the after summary gives no time for its cadences (`onset`, `measureLength`, `beat`)."
      : [],
    lacksCadence(after, "unmet")
      ? "**No unmet conditions**: the after summary does not record them (`unmet`), so the tally above is empty."
      : [],
    lacks(after, "measures")
      ? "**Places inside a parting place** are named by the enclosing place and how far into it they start: the after summary has no measure table (`measures`)."
      : [],
  ].flat();
  return [
    "## What this report cannot give",
    gaps.length === 0
      ? "Nothing: both summaries hold every field it reads."
      : gaps.map((each) => `- ${each}`).join("\n"),
  ].join("\n\n");
}
