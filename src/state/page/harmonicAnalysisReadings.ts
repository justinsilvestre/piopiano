/** The ways of hearing the whole passage that the analysis page offers, and which hypotheses the chosen one takes in. */
import {
  type Analysis,
  type Layer,
  layers,
} from "#state/harmonicAnalysis/analysis.ts";
import { type Belief, spanUntil } from "#state/harmonicAnalysis/belief.ts";
import { measuresLabel } from "#state/harmonicAnalysis/position.ts";
import { type Reading, readingsAt } from "#state/harmonicAnalysis/reading.ts";
import { heardUntil } from "#state/page/harmonicAnalysisTimeline.ts";

/**
 * What the timeline brings out: every hypothesis considered, only the best-supported reading,
 * or the reading that takes up a given hypothesis which the best-supported one leaves out.
 */
export type HeardAs =
  | { kind: "Everything" }
  | { kind: "BestSupported" }
  | { kind: "Alternative"; rootId: string };

export type Choice = Readonly<{
  heardAs: HeardAs;
  isChosen: boolean;
  /** The hypothesis that sets an alternative reading apart, and the measures it lies in. */
  root: Belief | undefined;
  place: string | undefined;
}>;

/** The choices at the given event: everything, the best-supported reading, and each alternative to it. */
export function choices(
  analysis: Analysis,
  eventIndex: number,
  heardAs: HeardAs,
): readonly Choice[] {
  const until = heardUntil(analysis, eventIndex);
  const shown = effective(analysis, eventIndex, heardAs);
  const alternatives = readingsAt(analysis, eventIndex).flatMap(({ root }) =>
    root === undefined ? [] : [root],
  );
  return [
    plain({ kind: "Everything" }, shown),
    plain({ kind: "BestSupported" }, shown),
    ...alternatives.map((root) => ({
      heardAs: { kind: "Alternative", rootId: root.hypothesis.id } as const,
      isChosen:
        shown.kind === "Alternative" && shown.rootId === root.hypothesis.id,
      root,
      place: measuresLabel(analysis, spanUntil(root.span, until)),
    })),
  ];
}

/** The choices gathered by the timeline row their setting-apart hypothesis lies in, after the choices that apply to every row. */
export type ChoiceGroups = Readonly<{
  general: readonly Choice[];
  rows: readonly Readonly<{ layer: Layer; choices: readonly Choice[] }>[];
}>;

export function choiceGroups(
  analysis: Analysis,
  eventIndex: number,
  heardAs: HeardAs,
): ChoiceGroups {
  const all = choices(analysis, eventIndex, heardAs);
  return {
    general: all.filter((choice) => choice.root === undefined),
    rows: layers.flatMap((layer) => {
      const inRow = all.filter(
        (choice) => choice.root?.hypothesis.layer === layer,
      );
      return inRow.length === 0 ? [] : [{ layer, choices: inRow }];
    }),
  };
}

/** The hypotheses of the reading being shown, or nothing when everything is shown. */
export function membersHeard(
  analysis: Analysis,
  eventIndex: number,
  heardAs: HeardAs,
): ReadonlySet<string> | undefined {
  return readingHeard(analysis, eventIndex, heardAs)?.memberIds;
}

/** What is shown at the given event: the choice made, or everything while the chosen alternative has not come up yet. */
function effective(
  analysis: Analysis,
  eventIndex: number,
  heardAs: HeardAs,
): HeardAs {
  const isAvailable =
    heardAs.kind !== "Alternative" ||
    readingHeard(analysis, eventIndex, heardAs) !== undefined;
  return isAvailable ? heardAs : { kind: "Everything" };
}

function readingHeard(
  analysis: Analysis,
  eventIndex: number,
  heardAs: HeardAs,
): Reading | undefined {
  if (heardAs.kind === "Everything") return undefined;
  const readings = readingsAt(analysis, eventIndex);
  return heardAs.kind === "BestSupported"
    ? readings[0]
    : readings.find(({ root }) => root?.hypothesis.id === heardAs.rootId);
}

function plain(heardAs: HeardAs, shown: HeardAs): Choice {
  return {
    heardAs,
    isChosen: heardAs.kind === shown.kind,
    root: undefined,
    place: undefined,
  };
}
