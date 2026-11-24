/** Writes as Markdown how many readings the engine offers per moment where the experts agree and where they differ, and how much music it leaves without a chord. */
import { perTime, share, wholeNotes } from "../runs/figure-format.ts";
import type { MomentTally, MusicBlanks } from "./moment-readings.ts";
import type { MomentFigures } from "./moments-by-agreement.ts";

export const MOMENT_EXPLANATION =
  "The mean number of distinct keys, and of distinct chords by root and quality, among the hypotheses the screen shows at each moment, over the time during which the two experts name the same key (or chord) and over the time they name different ones, at the time and in hindsight. The third row counts chords of the same root once, so that a triad and its seventh chord count as one reading. The fourth row counts each group of rival readings of the same notes as one reading, as the analysis screen gathers them into one bar beside the chord heard, using the screen's own grouping; a rival alone, or one that reads other notes, counts on its own. For a kind with one expert, all of the expert's time counts as agreeing. If the engine is as unsure as the experts are, it offers more readings per moment where they differ than where they agree. Figures at the time come from the snapshot at the last event of each stretch; hindsight figures from the last snapshot.";

export const BLANK_EXPLANATION =
  "The share of the music during which the screen shows no chord hypothesis at the moment, so that the engine offers no chord at all: at the time, from the snapshot after the moment's own event, as the screen shows it with the cursor there, and in hindsight, from the last snapshot. Then, of the time during which the experts name the same chord, the share during which the engine offers none, at the time from the snapshot at the last event of each stretch.";

type MomentRow = Readonly<{ name: string; moments: MomentFigures }>;

const ROWS = [
  ["Keys", "keys", "keys"],
  ["Chords", "chords", "chords"],
  ["Chords, one per root", "chords", "roots"],
  ["Chords, rivals of the same notes as one", "chords", "groupedChords"],
] as const;

export function momentTable(rows: readonly MomentRow[]): string {
  return [
    "| | Layer | Whole notes where the experts agree | Per moment where they agree: at the time / in hindsight | Whole notes where they differ | Per moment where they differ: at the time / in hindsight |",
    "|---|---|---|---|---|---|",
    ...rows.flatMap(({ name, moments }) =>
      ROWS.map(([words, layer, count]) => {
        const cells = (agreement: "Agree" | "Differ") => {
          const category = `${layer}${agreement}` as const;
          const then = moments.atTheTime[category];
          const now = moments.hindsight[category];
          return `${wholeNotes(now.time)} | ${perTime(then[count], then.time)} / ${perTime(now[count], now.time)}`;
        };
        return `| ${name} | ${words} | ${cells("Agree")} | ${cells("Differ")} |`;
      }),
    ),
  ].join("\n");
}

export function blankTable(
  rows: readonly (MomentRow & Readonly<{ blanks: MusicBlanks }>)[],
): string {
  const blank = (tally: MomentTally) => share(tally.blank, tally.time);
  return [
    "| | Whole notes of music | No chord offered: at the time / in hindsight | Whole notes where the experts name the same chord | No chord offered there: at the time / in hindsight |",
    "|---|---|---|---|---|",
    ...rows.map(({ name, moments, blanks }) => {
      const music = `${share(blanks.atTheTime, blanks.time)} / ${share(blanks.hindsight, blanks.time)}`;
      const agreed = `${blank(moments.atTheTime.chordsAgree)} / ${blank(moments.hindsight.chordsAgree)}`;
      return `| ${name} | ${wholeNotes(blanks.time)} | ${music} | ${wholeNotes(moments.hindsight.chordsAgree.time)} | ${agreed} |`;
    }),
  ].join("\n");
}
