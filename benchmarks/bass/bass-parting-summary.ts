/** Writes as Markdown, for each group of pieces, where the engine prefers the experts' chord over another bass and how the experts' bass stands among the engine's. */

import { share, wholeNotes } from "../runs/figure-format.ts";
import {
  type BassPartingFigures,
  partedTimeOf,
} from "./bass-parting-figures.ts";
import { BASS_STANDINGS } from "./bass-standing.ts";

/** One row: a group, and its figures summed over its pieces. */
export type BassPartingRow = Readonly<{
  name: string;
  figures: BassPartingFigures;
}>;

/** Says in sentences what the table's figures are. */
export const BASS_PARTING_EXPLANATION =
  "Where the experts name a chord and its bass: both experts name the same chord, by root and triad quality, with the same member in the bass, or, for a kind with one expert, that expert's own labels whose figure settles the bass. Of that time, in hindsight, the share during which the engine prefers the experts' chord, then the share of that time during which it also has the same member in the bass. Of the time it prefers their chord over another bass, the shares in which a bass on the experts' note is never opened, is set aside (closed, unlikely, or beyond its margin there), is offered behind the engine's bass, is missing because the engine's chord does not have that member (the experts put a seventh in the bass and the engine hears a triad), or is the bass the engine takes, though it gives the chord another member in the bass. Places: how many unbroken stretches of a piece there are, each with one bass of the engine's against the experts'. Each piece's report lists its places.";

const HEADER = [
  "",
  "Whole notes of chord and bass",
  "Engine prefers the experts' chord",
  "Of that, same bass",
  "Another bass: never opened / set aside / offered behind / no such member / taken",
  "Places",
];

export function bassPartingTable(rows: readonly BassPartingRow[]): string {
  return [
    `| ${HEADER.join(" | ")} |`,
    `|${"---|".repeat(HEADER.length)}`,
    ...rows.map((row) => `| ${cellsOf(row).join(" | ")} |`),
  ].join("\n");
}

function cellsOf({ name, figures }: BassPartingRow): readonly string[] {
  const parted = partedTimeOf(figures);
  const standings = BASS_STANDINGS.map((standing) =>
    share(figures.standings[standing], parted),
  );
  const places = BASS_STANDINGS.reduce(
    (sum, standing) => sum + figures.places[standing],
    0,
  );
  return [
    name,
    wholeNotes(figures.shared),
    share(figures.preferred, figures.shared),
    share(figures.sameBass, figures.preferred),
    standings.join(" / "),
    String(places),
  ];
}
