/** Counts the changed places of each layer and change by kind of piece, as a Markdown table. */
import type { MeasuredLayer } from "./layer-grounds.ts";
import type { PlaceChange } from "./place-changes.ts";
import { CHANGE_WORDS, CHANGES } from "./reading-change.ts";

const LAYERS = [
  "Key",
  "Chord",
  "Cadence",
] as const satisfies readonly MeasuredLayer[];

/**
 * One row per layer and change that has any place, one column per kind of piece and one for all:
 * the number of places, and for keys and chords their length in whole notes.
 */
export function countsTable(
  places: readonly PlaceChange[],
  kinds: readonly string[],
): string {
  const rows = LAYERS.flatMap((layer) =>
    CHANGES.flatMap((change) => {
      const these = places.filter(
        (each) => each.layer === layer && each.change === change,
      );
      if (these.length === 0) return [];
      const cells = [
        ...kinds.map((kind) => these.filter((each) => each.kind === kind)),
        these,
      ];
      return [
        `| ${layer} | ${CHANGE_WORDS[change]} | ${cells.map(cellOf).join(" | ")} |`,
      ];
    }),
  );
  if (rows.length === 0) return "No place changed.";
  return [
    `| Layer | Change | ${[...kinds, "All"].join(" | ")} |`,
    `|---|---|${[...kinds, "All"].map(() => "---").join("|")}|`,
    ...rows,
  ].join("\n");
}

function cellOf(places: readonly PlaceChange[]): string {
  if (places.length === 0) return "–";
  const lengths = places.flatMap((each) => each.length ?? []);
  if (lengths.length === 0) return String(places.length);
  const total = lengths.reduce((sum, each) => sum + each, 0);
  return `${places.length} (${Number(total.toFixed(2))} wn)`;
}
