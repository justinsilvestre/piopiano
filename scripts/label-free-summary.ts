/**
 * Summarises the checks that need no expert's analysis over a spread of pieces: a table per check with a row for each piece, each kind, and all of them,
 * and the same figures by section, row, and figure for comparing two runs.
 */
import type { SummaryFigures } from "../benchmarks/runs/summary-figures.ts";
import type { LayerFigures, PassageFigures } from "./label-free-figures.ts";
import type { ScreenFigures } from "./label-free-screen.ts";
import type { ScreenPlaces } from "./label-free-screen-places.ts";

/** One piece's figures, with its measures counted and the places, by measure and beat, where a reading was preferred late. */
export type SpreadResult = Readonly<{
  id: string;
  kind: string;
  measures: number;
  figures: PassageFigures;
  latePlaces: Readonly<{ chord: readonly string[]; key: readonly string[] }>;
  screen: ScreenFigures;
  screenPlaces: ScreenPlaces;
}>;

type Totals = Readonly<{
  measures: number;
  figures: PassageFigures;
  screen: ScreenFigures;
}>;

type Column = Readonly<{ name: string; valueOf: (totals: Totals) => number }>;

type Section = Readonly<{ title: string; columns: readonly Column[] }>;

/** The most places of late readings listed for each piece and layer. */
const LISTED = 8;

/** The most places of a fault of the screen listed for each piece and check. */
const SCREEN_LISTED = 3;

const layers = [
  ["chord", "Chord"],
  ["key", "Key"],
] as const;

const share = (time: number, totals: Totals) =>
  totals.figures.time === 0 ? 0 : (100 * time) / totals.figures.time;

const perMoment = (count: number, totals: Totals) =>
  totals.figures.time === 0 ? 0 : count / totals.figures.time;

const SECTIONS: readonly Section[] = [
  {
    title: "Changes of the preferred reading",
    columns: layers.flatMap(([layer, name]) => [
      { name: `${name} changes`, valueOf: (t) => t.figures[layer].changes },
      {
        name: `${name} changes per measure`,
        valueOf: (t) =>
          t.measures === 0 ? 0 : t.figures[layer].changes / t.measures,
      },
    ]),
  },
  {
    title: "Music with no preferred reading",
    columns: layers.flatMap(([layer, name]) =>
      (["blankAtTheTime", "blankInHindsight"] as const).flatMap((moment) =>
        stretchColumns(
          `No ${name.toLowerCase()} ${moment === "blankAtTheTime" ? "at the time" : "in hindsight"}`,
          (figures) => figures[moment],
          layer,
        ),
      ),
    ),
  },
  {
    title: "Readings preferred in the end that were not offered when heard",
    columns: layers.flatMap(([layer, name]) =>
      stretchColumns(`${name} preferred late`, (each) => each.late, layer),
    ),
  },
  {
    title: "Numerals row: bars of several chords hidden and shown again",
    columns: [
      { name: "Bar-events", valueOf: (t) => t.screen.barEvents },
      { name: "Hidings", valueOf: (t) => t.screen.hidings.length },
      {
        name: "Hidden for one event",
        valueOf: (t) =>
          t.screen.hidings.filter((each) => each.isShownNext).length,
      },
      {
        name: "Shown again later",
        valueOf: (t) =>
          t.screen.hidings.filter((each) => each.isShownLater).length,
      },
    ],
  },
  {
    title: "Numerals row: bars that change row",
    columns: [
      {
        name: "Moves of readings of one chord",
        valueOf: (t) =>
          t.screen.rowMoves.filter((each) => !each.isOfSeveralChords).length,
      },
      {
        name: "Moves of readings of several chords",
        valueOf: (t) =>
          t.screen.rowMoves.filter((each) => each.isOfSeveralChords).length,
      },
    ],
  },
  {
    title: "Rows that contradict each other",
    columns: [
      ...(["bassDisagreements", "keyDisagreements"] as const).flatMap(
        (check) => {
          const name =
            check === "bassDisagreements"
              ? "Bass of Voices row differs from the numeral's"
              : "Key of the numeral differs from the Keys row's";
          return [
            {
              name: `${name}, % of time`,
              valueOf: (t: Totals) =>
                share(
                  t.screen[check].reduce((sum, run) => sum + run.time, 0),
                  t,
                ),
            },
            {
              name: `${name}, places`,
              valueOf: (t: Totals) => t.screen[check].length,
            },
          ];
        },
      ),
    ],
  },
  {
    title: "Readings offered at each moment, in hindsight",
    columns: [
      { name: "Keys", valueOf: (t) => perMoment(t.figures.keys, t) },
      { name: "Chords", valueOf: (t) => perMoment(t.figures.chords, t) },
    ],
  },
];

function stretchColumns(
  name: string,
  stretchesOf: (figures: LayerFigures) => LayerFigures["late"],
  layer: "chord" | "key",
): readonly Column[] {
  return [
    {
      name: `${name}, % of time`,
      valueOf: (t) => share(stretchesOf(t.figures[layer]).time, t),
    },
    {
      name: `${name}, places`,
      valueOf: (t) => stretchesOf(t.figures[layer]).starts.length,
    },
  ];
}

/** The rows of the summary: each piece by its id, each kind, and all of them. */
function rowsOf(results: readonly SpreadResult[]): readonly [string, Totals][] {
  const kinds = [...new Set(results.map((each) => each.kind))];
  return [
    ...results.map((each): [string, Totals] => [each.id, each]),
    ...kinds.map((kind): [string, Totals] => [
      kind,
      summed(results.filter((each) => each.kind === kind)),
    ]),
    ["All pieces", summed(results)],
  ];
}

export function spreadFiguresOf(
  results: readonly SpreadResult[],
): SummaryFigures {
  const rows = rowsOf(results);
  return Object.fromEntries(
    SECTIONS.map((section) => [
      section.title,
      Object.fromEntries(
        rows.map(([row, totals]) => [
          row,
          Object.fromEntries(
            section.columns.map((column) => [
              column.name,
              rounded(column.valueOf(totals)),
            ]),
          ),
        ]),
      ),
    ]),
  );
}

export function spreadSummaryMarkdown(
  title: string,
  results: readonly SpreadResult[],
): string {
  const rows = rowsOf(results);
  return [
    `# ${title}`,
    `${results.length} pieces, ${summed(results).measures} measures, ${summed(results).figures.events} events, heard as written. Times are shares of the music's duration.`,
    ...SECTIONS.flatMap((section) => [
      `## ${section.title}`,
      tableOf(section, rows),
    ]),
    "## Places of readings preferred late",
    results.map(latePlacesLine).join("\n"),
    "## Places of the screen's faults, the worst first",
    results.map(screenPlacesLine).join("\n"),
    "",
  ].join("\n\n");
}

function tableOf(section: Section, rows: readonly [string, Totals][]) {
  return [
    `| Piece | ${section.columns.map((each) => each.name).join(" | ")} |`,
    `|---|${section.columns.map(() => "---").join("|")}|`,
    ...rows.map(
      ([row, totals]) =>
        `| ${row} | ${section.columns.map((each) => formatted(each.valueOf(totals))).join(" | ")} |`,
    ),
  ].join("\n");
}

function latePlacesLine({ id, latePlaces }: SpreadResult): string {
  const listed = (places: readonly string[]) =>
    places.length === 0
      ? "none"
      : `${places.slice(0, LISTED).join(", ")}${places.length > LISTED ? `, and ${places.length - LISTED} more` : ""}`;
  return `- **${id}**: chords ${listed(latePlaces.chord)}; keys ${listed(latePlaces.key)}`;
}

function screenPlacesLine({ id, screenPlaces }: SpreadResult): string {
  const listed = (places: ScreenPlaces[keyof ScreenPlaces]) =>
    places.length === 0
      ? "none"
      : places
          .slice(0, SCREEN_LISTED)
          .map((each) => each.place)
          .join(", ");
  return `- **${id}**: hidden and shown again ${listed(screenPlaces.hidings)}; bars that change row ${listed(screenPlaces.rowMoves)}; bass differs ${listed(screenPlaces.bassDisagreements)}; key differs ${listed(screenPlaces.keyDisagreements)}`;
}

function summed(results: readonly Totals[]): Totals {
  const layer = (name: "chord" | "key"): LayerFigures => {
    const all = results.map((each) => each.figures[name]);
    const stretches = (
      moment: "blankAtTheTime" | "blankInHindsight" | "late",
    ) => ({
      time: total(all.map((each) => each[moment].time)),
      starts: all.flatMap((each) => each[moment].starts),
    });
    return {
      changes: total(all.map((each) => each.changes)),
      blankAtTheTime: stretches("blankAtTheTime"),
      blankInHindsight: stretches("blankInHindsight"),
      late: stretches("late"),
    };
  };
  const of = (pick: (figures: PassageFigures) => number) =>
    total(results.map((each) => pick(each.figures)));
  return {
    measures: total(results.map((each) => each.measures)),
    figures: {
      events: of((each) => each.events),
      time: of((each) => each.time),
      chord: layer("chord"),
      key: layer("key"),
      keys: of((each) => each.keys),
      chords: of((each) => each.chords),
    },
    screen: {
      barEvents: total(results.map((each) => each.screen.barEvents)),
      hidings: results.flatMap((each) => each.screen.hidings),
      rowMoves: results.flatMap((each) => each.screen.rowMoves),
      bassDisagreements: results.flatMap(
        (each) => each.screen.bassDisagreements,
      ),
      keyDisagreements: results.flatMap((each) => each.screen.keyDisagreements),
    },
  };
}

const total = (values: readonly number[]) =>
  values.reduce((sum, each) => sum + each, 0);

const rounded = (value: number) => Number(value.toFixed(2));

const formatted = (value: number) =>
  Number.isInteger(value) ? String(value) : value.toFixed(2);
