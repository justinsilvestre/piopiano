/** Writes as Markdown how many chords the engine offers only behind others per moment, and the share of them that is an expert's chord, by relation and by rule. */
import { share, wholeNotes } from "../runs/figure-format.ts";
import { ALL_COPIES, RELATIONS, RULES_BY_RELATION } from "./copy-relations.ts";
import type { CopyTally, CopyYield } from "./copy-yield.ts";

export const COPY_YIELD_EXPLANATION =
  "In hindsight, from the last snapshot: the mean number of distinct chords, by root and quality, that the screen shows at each moment only as chords offered behind others (copies), and the share of that time during which such a chord is an expert's chord, over the time the two experts name the same chord and over the time they name different ones (where either expert's chord counts). A chord that the preferred reading, a ranked rival, a held chord or a pedal also shows is not counted. The first rows count every copy, then each relation of a copy's rule to the chord preferred, then each rule; a chord offered by copies of two rules counts under each of them, and once in the rows above. For a kind with one expert, all of the expert's time counts as agreeing.";

/** The heading of the summary's section on the copies by relation. */
export const COPY_RELATION_SECTION =
  "Chords offered behind others, by relation";

type YieldRow = Readonly<{ name: string; copies: CopyYield }>;

const TOLERANCE = 1e-9;

export function copyRelationTable(rows: readonly YieldRow[]): string {
  return tableOf(rows, [ALL_COPIES, ...RELATIONS]);
}

export function copyRuleTable(rows: readonly YieldRow[]): string {
  return tableOf(
    rows,
    RELATIONS.flatMap((relation) => RULES_BY_RELATION[relation]),
  );
}

function tableOf(rows: readonly YieldRow[], groups: readonly string[]): string {
  return [
    "| | Copies | Whole notes where the experts agree | Per moment where they agree | The experts' chord, share | Whole notes where they differ | Per moment where they differ | An expert's chord, share |",
    "|---|---|---|---|---|---|---|---|",
    ...rows.flatMap(({ name, copies }) =>
      groups.map(
        (group) =>
          `| ${name} | ${group} | ${cellsOf(copies.agree, group)} | ${cellsOf(copies.differ, group)} |`,
      ),
    ),
  ].join("\n");
}

function cellsOf(tally: CopyTally, group: string): string {
  const chords = tally.chords[group] ?? 0;
  const perMoment =
    tally.time <= TOLERANCE ? "–" : (chords / tally.time).toFixed(3);
  return `${wholeNotes(tally.time)} | ${perMoment} | ${share(tally.experts[group] ?? 0, chords)}`;
}
