/**
 * Measures one piece: the engine's readings against each expert's analysis, and, where there are two experts,
 * the experts against each other over the same measures and what the engine offers where they differ and where they agree,
 * and at the moments the experts label single ideas.
 */
import {
  analyse,
  type Snapshot,
} from "#state/harmonicAnalysis/engine/engine.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import type { Measure } from "#state/score/measure.ts";
import type { Step } from "#state/score/step.ts";
import { comparedSpansOf } from "../analysts/analyst-comparison.ts";
import { type PairTotals, pairTotalsOf } from "../analysts/analyst-totals.ts";
import { minutesOf, scoreFactsOf } from "../cadences/cadence-score.ts";
import {
  type CadenceFigures,
  cadenceFiguresOf,
} from "../cadences/cadence-standing.ts";
import { type RestsOnTable, restsOnTableOf } from "../changes/rests-on.ts";
import { type PedalFigures, pedalFiguresOf } from "../ideas/pedal-figures.ts";
import {
  type PhraseFigures,
  phraseFiguresOf,
} from "../phrases/phrase-figures.ts";
import { type Totals, totalsOf } from "../readings/agreement-totals.ts";
import {
  chordSegmentationOf,
  type ExpertSegmentation,
  preferredChordsOf,
} from "../readings/chord-segmentation.ts";
import {
  type Differences,
  differencesOf,
} from "../readings/expert-differences.ts";
import {
  type LabelAgreement,
  labelAgreementsOf,
} from "../readings/label-agreement.ts";
import {
  endOf,
  type PieceReadings,
  pieceReadingsOf,
} from "../readings/piece-readings.ts";
import {
  type Retentions,
  retentionsOf,
  summedRetentions,
} from "../readings/reading-retention.ts";
import { labelledCadencesOf } from "../references/cadence-labels.ts";
import { expertTimelineOf } from "../references/expert-timeline.ts";
import { type Alignment, alignmentOf } from "../references/label-fit.ts";
import {
  type MeasureTable,
  measureTableOf,
} from "../references/measure-table.ts";
import {
  dcmlPedalsOf,
  romanTextPedalsOf,
} from "../references/pedal-references.ts";
import { phraseMarksOf } from "../references/phrase-marks.ts";
import {
  dcmlPhrasesOf,
  markedPhrasesOf,
} from "../references/phrase-references.ts";
import { type PlacedLabel, placeLabels } from "../references/place-labels.ts";
import {
  type RomanText,
  readRomanText,
} from "../references/read-roman-text.ts";
import { referenceCadencesOf } from "../references/reference-cadences.ts";
import { type Passage, passageOf } from "../references/reference-passage.ts";
import { themeEndOf as themeEndIn } from "../references/theme-end.ts";

/**
 * What to measure: the piece's score as the extraction gives it, each expert's analysis in RomanText,
 * with the table of the expert's cadence labels where the expert labels cadences (DCML's harmonies table)
 * and whether the expert marks phrase ends with "||",
 * whether it runs to its end or to the end of its theme, and the number of measures to stop after, if any.
 */
export type PieceJob = Readonly<{
  score: Readonly<{ steps: readonly Step[]; measures: readonly Measure[] }>;
  experts: readonly Readonly<{
    name: string;
    text: string;
    cadenceTable: string | undefined;
    marksPhraseEnds: boolean;
  }>[];
  ends: "Piece" | "Theme";
  measures: number | undefined;
}>;

/** The figures for one expert: labels counted, the preferred reading's totals, the retention of the expert's readings, and how the analysis lines up with the score. */
export type ExpertFigures = Readonly<{
  expert: string;
  labels: number;
  totals: Totals;
  retentions: Retentions;
  alignment: Alignment;
}>;

/** One expert's labels, compared label by label, for the piece's own report. */
export type ExpertDetail = Readonly<{
  expert: string;
  agreements: readonly LabelAgreement[];
  retentions: readonly Retentions[];
}>;

export type PieceMeasurement = Readonly<{
  events: number;
  lastMeasure: number | undefined;
  experts: readonly ExpertFigures[];
  between: PairTotals | undefined;
  differences: Differences | undefined;
  cadences: CadenceFigures;
  phrases: PhraseFigures;
  pedals: PedalFigures;
  segmentation: readonly ExpertSegmentation[];
  /** Which kinds of hypothesis rest on which, as the last snapshot shows it. */
  restsOn: RestsOnTable;
  measures: MeasureTable;
  details: readonly ExpertDetail[];
}> &
  PieceReadings;

/** What a piece is measured on besides the engine's snapshots: each expert's analysis as read, and the passage the engine hears. */
export type PreparedPiece = Readonly<{
  romanTexts: readonly RomanText[];
  passage: Passage;
}>;

export function measurePiece(job: PieceJob): PieceMeasurement {
  const prepared = preparedPiece(job);
  return scoredPiece(job, prepared, analyse(observe(prepared.passage.steps)));
}

export function preparedPiece(job: PieceJob): PreparedPiece {
  const romanTexts = job.experts.map((each) =>
    readRomanText(each.text, "Last"),
  );
  const passage = passageOf(job.score, {
    last: themeEndOf(job),
    count: job.measures,
    hasMeasureZero: romanTexts.some((each) =>
      each.labels.some((label) => label.measure === 0),
    ),
  });
  return { romanTexts, passage };
}

/** Measures the engine's snapshots of the prepared piece, whether just made or kept from an earlier run. */
export function scoredPiece(
  job: PieceJob,
  { romanTexts, passage }: PreparedPiece,
  snapshots: readonly Snapshot[],
): PieceMeasurement {
  const onsets = passage.steps.map((step) => step.timestamp);
  const placed = romanTexts.map((each) => placeLabels(each, passage.spans));
  const details = job.experts.map((each, index) => {
    const labels = placed[index] ?? [];
    const last = snapshots.at(-1);
    return {
      expert: each.name,
      agreements:
        last === undefined ? [] : labelAgreementsOf(labels, last, onsets),
      retentions: retentionsOf(labels, snapshots, onsets),
    };
  });
  const [one, other] = placed;
  const spans =
    one && other ? comparedSpansOfPlaced(one, other, passage) : undefined;
  return {
    events: passage.steps.length,
    lastMeasure: passage.lastMeasure,
    experts: details.map((detail, index) =>
      figuresOf(detail, romanTexts[index], passage),
    ),
    between: spans && pairTotalsOf(spans),
    differences: spans && differencesOf(spans, snapshots, onsets),
    cadences: cadencesOf(job, { placed, romanTexts, snapshots, passage }),
    phrases: phrasesOf(job, { placed, romanTexts, snapshots, passage }),
    pedals: pedalsOf(job, { placed, romanTexts, snapshots, passage }),
    segmentation: chordSegmentationOf(
      job.experts.map((each, index) => ({
        name: each.name,
        labels: placed[index] ?? [],
      })),
      preferredChordsOf(snapshots, onsets, endOf(passage)),
    ),
    restsOn: restsOnTableOf(snapshots.at(-1)?.hypotheses ?? new Map()),
    measures: measureTableOf(passage.spans, passage.steps),
    details,
    ...pieceReadingsOf(
      job.experts.map((each, index) => ({
        name: each.name,
        labels: placed[index] ?? [],
      })),
      spans,
      { snapshots, passage },
    ),
  };
}

function cadencesOf(
  job: PieceJob,
  {
    placed,
    romanTexts,
    snapshots,
    passage,
  }: Readonly<{
    placed: readonly (readonly PlacedLabel[])[];
    romanTexts: readonly RomanText[];
    snapshots: readonly Snapshot[];
    passage: Passage;
  }>,
): CadenceFigures {
  const score = scoreFactsOf(
    passage,
    romanTexts[0] ?? { beatLength: 0.25, meters: [] },
  );
  const reference = referenceCadencesOf(
    job.experts.map((each, index) => ({
      name: each.name,
      labels: placed[index] ?? [],
      labelled:
        each.cadenceTable === undefined
          ? undefined
          : labelledCadencesOf(each.cadenceTable),
      phraseMarks: each.marksPhraseEnds ? phraseMarksOf(each.text) : undefined,
    })),
    score,
  );
  return cadenceFiguresOf(
    reference,
    snapshots,
    {
      onsets: passage.steps.map((step) => step.timestamp),
      minutes: minutesOf(passage),
    },
    score,
  );
}

/** What the engine does with the phrases of the first expert who marks them: DCML's in its harmonies table, or those of an expert who marks phrase ends. */
function phrasesOf(
  job: PieceJob,
  { placed, romanTexts, snapshots, passage }: Parameters<typeof cadencesOf>[1],
): PhraseFigures {
  const index = job.experts.findIndex(
    (each) => each.cadenceTable !== undefined || each.marksPhraseEnds,
  );
  const expert = job.experts[index];
  const phrases =
    expert === undefined
      ? []
      : expert.cadenceTable !== undefined
        ? dcmlPhrasesOf(expert.cadenceTable, passage.spans)
        : markedPhrasesOf(expert.text, placed[index] ?? []);
  return phraseFiguresOf(
    { expert: expert?.name, phrases },
    snapshots,
    {
      onsets: passage.steps.map((step) => step.timestamp),
      minutes: minutesOf(passage),
    },
    scoreFactsOf(passage, romanTexts[0] ?? { beatLength: 0.25, meters: [] }),
  );
}

/** What the engine does with the pedal points each expert marks: DCML's in its harmonies table, and the others' in their analyses' `Pedal:` lines. */
function pedalsOf(
  job: PieceJob,
  { placed, romanTexts, snapshots, passage }: Parameters<typeof cadencesOf>[1],
): PedalFigures {
  const score = scoreFactsOf(
    passage,
    romanTexts[0] ?? { beatLength: 0.25, meters: [] },
  );
  return pedalFiguresOf(
    job.experts.map((each, index) => ({
      name: each.name,
      labels: placed[index] ?? [],
      pedals:
        each.cadenceTable === undefined
          ? romanTextPedalsOf(each.text, score)
          : dcmlPedalsOf(each.cadenceTable, passage.spans),
    })),
    snapshots,
    {
      onsets: passage.steps.map((step) => step.timestamp),
      minutes: minutesOf(passage),
    },
    score,
  );
}

/** The last measure of the theme, where the piece is analysed to its theme's end, as the first analysis marks it. Throws where it does not. */
function themeEndOf(job: PieceJob): number | undefined {
  if (job.ends === "Piece") return undefined;
  const end = themeEndIn(job.experts[0]?.text ?? "");
  if (end === undefined)
    throw new Error("the first analysis does not mark where the theme ends");
  return end;
}

function comparedSpansOfPlaced(
  one: readonly PlacedLabel[],
  other: readonly PlacedLabel[],
  passage: Passage,
) {
  return comparedSpansOf(
    expertTimelineOf(one, passage.spans),
    expertTimelineOf(other, passage.spans),
  );
}

function figuresOf(
  detail: ExpertDetail,
  romanText: RomanText | undefined,
  passage: Passage,
): ExpertFigures {
  return {
    expert: detail.expert,
    labels: detail.agreements.length,
    totals: totalsOf(detail.agreements),
    retentions: summedRetentions(detail.retentions),
    alignment: romanText
      ? alignmentOf(romanText, passage.spans, passage.steps)
      : { fit: 0, shifted: 0 },
  };
}
