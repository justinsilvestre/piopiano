/**
 * Writes, as Markdown, how two runs of `bench:analysis` differ place by place: each changed reading by class and kind of piece,
 * where each change arose, the conditions lost cadences fail, and where earlier permitted losses stand.
 */
import { layerGroundsOf, mergedRestsOn } from "./layer-grounds.ts";
import { type Grounds, groundsOf } from "./loss-grounds.ts";
import { type PermittedLoss, permittedLossOf } from "./permitted-losses.ts";
import { permittedSection } from "./permitted-section.ts";
import { countsTable } from "./place-change-counts.ts";
import { placeLine } from "./place-change-lines.ts";
import { type PlaceChange, placeChangesOf } from "./place-changes.ts";
import {
  gapsSection,
  restsOnSection,
  unmetSection,
} from "./place-changes-sections.ts";
import { CHANGE_WORDS, CHANGES } from "./reading-change.ts";
import { isShared, kindsInOrder, type Run } from "./summary-piece.ts";

const CLASSES = `**Classes.** Offered in hindsight means preferred, or offered and not preferred; a cadence counts as offered while named.
- **Lost**: offered in hindsight before, not after. **Weakened**: preferred before, offered and not preferred after.
- **Gained** and **Strengthened**: the reverse of those two.
- **Offered at the time only**: offered in hindsight in neither run; never offered before, offered at the time and then dropped after. A gain at the time, and no loss in hindsight.
- **No longer offered at the time**: the reverse.

Lengths are in whole notes (wn). A cadence's music, for its grounds, runs from one measure before its arrival to one beat after it, a choice of this report.`;

/** `permitted` is the list of losses accepted earlier, if given, and `lostIn` the commit the after run is of, if known. */
export function placeChangesReport(
  before: Run,
  after: Run,
  {
    permitted,
    lostIn,
  }: Readonly<{
    permitted: readonly PermittedLoss[] | undefined;
    lostIn: string;
  }>,
): string {
  const places = placeChangesOf(before.pieces, after.pieces);
  const tables = [...before.pieces, ...after.pieces].flatMap((each) =>
    each.restsOn === undefined ? [] : [each.restsOn],
  );
  const table = tables.length === 0 ? undefined : mergedRestsOn(tables);
  const layers = table && layerGroundsOf(table);
  const grounded = places.map((place) => ({
    place,
    grounds: groundsOf(place, places, layers),
  }));
  const tier = (shared: boolean) =>
    grounded.filter((each) => each.place.isShared === shared);
  const piecesOf = (shared: boolean) =>
    after.pieces.filter((each) => (shared ? isShared(each) : true));
  return [
    `# Changes place by place\n\nBefore: \`${before.name}\`. After: \`${after.name}\`.\n\n${CLASSES}`,
    tierSection(
      "Readings two experts share",
      tier(true),
      kindsInOrder(piecesOf(true)),
    ),
    tierSection(
      "Readings of one expert, and cadences one expert gives",
      tier(false),
      kindsInOrder(piecesOf(false)),
    ),
    restsOnSection(table, tables.length, layers),
    unmetSection(places),
    gapsSection(before, after),
    ...(permitted === undefined
      ? []
      : [permittedSection(permitted, after.pieces)]),
    newLossesSection(grounded, lostIn),
  ].join("\n\n");
}

type Grounded = Readonly<{ place: PlaceChange; grounds: Grounds }>;

function tierSection(
  title: string,
  grounded: readonly Grounded[],
  kinds: readonly string[],
): string {
  const lists = CHANGES.flatMap((change) => {
    const these = grounded.filter((each) => each.place.change === change);
    return these.length === 0
      ? []
      : [
          `### ${CHANGE_WORDS[change]}\n\n${these.map((each) => placeLine(each.place, each.grounds)).join("\n")}`,
        ];
  });
  return [
    `## ${title}`,
    countsTable(
      grounded.map((each) => each.place),
      kinds,
    ),
    ...lists,
  ].join("\n\n");
}

/**
 * The run's new losses whose grounds stand as before or better, as entries ready for the list of permitted losses.
 * Where the grounds cannot be told, every loss is given, with a note saying so.
 */
function newLossesSection(
  grounded: readonly Grounded[],
  lostIn: string,
): string {
  const entries = grounded.flatMap(({ place, grounds }) =>
    place.change !== "Lost" || grounds.kind === "Worse"
      ? []
      : [
          {
            ...permittedLossOf(place, lostIn),
            note:
              grounds.kind === "Unknown"
                ? `Grounds unknown: ${grounds.why}.`
                : "",
          },
        ],
  );
  return [
    "## New losses to permit",
    `Lost places whose grounds are unchanged or better, or cannot be told (their note says so), ${entries.length} in all, as entries for the list of permitted losses. Fill in \`note\`, and \`lostIn\` where it is empty:`,
    `\`\`\`json\n${JSON.stringify(entries, undefined, 2)}\n\`\`\``,
  ].join("\n\n");
}
