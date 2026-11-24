/**
 * Prepares a passage of a reference piece for the analysis screen: the passage the benchmark analyses, as written,
 * with the score cut to the passage's measures, each step's place on that score, the experts' measures, and each expert's labels placed as the benchmark places them.
 */
import { keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import type { PreparedPassage } from "#state/harmonicAnalysis/preparedPassage.ts";
import type { Measure } from "#state/score/measure.ts";
import type { Step } from "#state/score/step.ts";
import { firstMeasuresOf } from "./first-measures.ts";
import { placeLabels } from "./place-labels.ts";
import { readRomanText } from "./read-roman-text.ts";
import { passageOf } from "./reference-passage.ts";

export type PassageRequest = Readonly<{
  name: string;
  title: string;
  musicXml: string;
  score: Readonly<{ steps: readonly Step[]; measures: readonly Measure[] }>;
  experts: readonly Readonly<{ name: string; text: string }>[];
  /** The last measure, in the experts' numbering, or undefined for the whole score. */
  last: number | undefined;
}>;

/** A step with the index it has in the score as the screen draws it, which survives the renumbering of the written order. */
type Tagged = Step & Readonly<{ scoreStep: number }>;

export function preparedPassageOf(request: PassageRequest): PreparedPassage {
  const romanTexts = request.experts.map((each) =>
    readRomanText(each.text, "Last"),
  );
  const tagged: Tagged[] = request.score.steps.map((step) => ({
    ...step,
    scoreStep: step.index,
  }));
  const passage = passageOf(
    { steps: tagged, measures: request.score.measures },
    {
      last: request.last,
      count: undefined,
      hasMeasureZero: romanTexts.some((each) =>
        each.labels.some((label) => label.measure === 0),
      ),
    },
  );
  const origin = passage.steps[0]?.timestamp ?? 0;
  const numbers = [...passage.spans.keys()];
  return {
    name: request.name,
    title: request.title,
    composer: "",
    excerpt: `Measures ${Math.min(...numbers)} to ${passage.lastMeasure ?? Math.max(...numbers)}`,
    musicXml: firstMeasuresOf(
      request.musicXml,
      measureCountOf(request.score.steps, passage.steps),
    ),
    steps: [...passage.steps],
    scoreSteps: passage.steps.map((step) => (step as Tagged).scoreStep),
    measures: [...passage.spans]
      .sort(([one], [other]) => one - other)
      .map(([number, span]) => ({
        number,
        start: span.start - origin,
        length: span.length,
      })),
    experts: request.experts.map((expert, index) => ({
      name: expert.name,
      labels: placeLabels(romanTexts[index] ?? EMPTY, passage.spans).map(
        (label) => ({
          numeral: label.numeral,
          key: keyName(label.key),
          measure: label.measure,
          beat: label.beat,
          start: label.onset - origin,
          end: label.end - origin,
        }),
      ),
    })),
  };
}

/**
 * How many of the score's measures, from its first, the passage reaches into.
 * The passage starts at the score's first measure, so cutting the measures after it leaves the steps of the score before it in place.
 */
function measureCountOf(
  scoreSteps: readonly Step[],
  passageSteps: readonly Step[],
): number {
  const reached = passageSteps.map(
    (step) => scoreSteps[(step as Tagged).scoreStep]?.measureIndex ?? 0,
  );
  return Math.max(-1, ...reached) + 1;
}

const EMPTY = { beatLength: 0.25, meters: [], labels: [] };
