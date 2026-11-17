/** Writes as Markdown what the engine does where the experts name the same reading: a table of shares of time, and a line per stretch to look at. */
import type { AgreedFigures, StandingTally } from "./agreed-readings.ts";
import type { PlacedDivergence } from "./piece-readings.ts";

/** Says in sentences what the table's figures are. */
export const AGREED_EXPLANATION =
  "Of the time during which the two experts name the same key, or the same chord by root and triad quality (a cadential six-four counting the same in either reading), the share during which the engine offers that reading, as the analysis screen shows it at each place, at the time and in hindsight, then the share during which it prefers it, and the greatest likelihood of a hypothesis holding it, averaged over the time. Of the time it does not prefer it, the shares during which the reading is kept behind another, set aside (closed, unlikely, or beyond its margin there), or never opened. For a kind with one expert, the expert's own readings stand in for the shared ones. Figures at the time come from the snapshot at the last event of each stretch; hindsight figures from the last snapshot.";

const WORDS = {
  RankedBehind: (likelihood: number) =>
    `their reading is kept behind it, with likelihood ${likelihood.toFixed(2)}`,
  SetAside: () => "their reading is set aside (closed or unlikely)",
  NeverOpened: () => "their reading is never opened",
  Preferred: () => "their reading is preferred",
};

export function agreedTable(
  rows: readonly Readonly<{ name: string; figures: AgreedFigures }>[],
): string {
  return [
    "| | Layer | Whole notes | Offered at the time | Offered in hindsight | Preferred at the time | Preferred in hindsight | Likelihood at the time | Likelihood in hindsight | Not preferred, at the time: behind / set aside / never opened | Not preferred, in hindsight: behind / set aside / never opened |",
    "|---|---|---|---|---|---|---|---|---|---|---|",
    ...rows.flatMap(({ name, figures }) =>
      (["key", "chord"] as const).map(
        (layer) =>
          `| ${name} | ${layer === "key" ? "Key" : "Chord"} | ${cellsOf(figures.atTheTime[layer], figures.hindsight[layer])} |`,
      ),
    ),
  ].join("\n");
}

function cellsOf(then: StandingTally, now: StandingTally): string {
  return [
    then.time.toFixed(1),
    share(offered(then), then.time),
    share(offered(now), now.time),
    share(then.Preferred, then.time),
    share(now.Preferred, now.time),
    average(then.likelihood, then.time),
    average(now.likelihood, now.time),
    rest(then),
    rest(now),
  ].join(" | ");
}

/** One stretch as a readable line, given who names the reading ("both experts name", "the expert names"). */
export function divergenceLine(each: PlacedDivergence, naming: string): string {
  const length = Number((each.end - each.onset).toFixed(2));
  return `- ${each.place}, ${length} whole notes: ${naming} ${each.reading}; the engine prefers ${each.heard}; ${WORDS[each.standing](each.likelihood)}.`;
}

const offered = (tally: StandingTally) => tally.Preferred + tally.RankedBehind;

function rest(tally: StandingTally): string {
  const notPreferred = tally.time - tally.Preferred;
  return [tally.RankedBehind, tally.SetAside, tally.NeverOpened]
    .map((part) => share(part, notPreferred))
    .join(" / ");
}

const share = (part: number, whole: number) =>
  whole <= 1e-9 ? "–" : `${((part / whole) * 100).toFixed(1)}%`;

const average = (sum: number, time: number) =>
  time <= 1e-9 ? "–" : (sum / time).toFixed(2);
