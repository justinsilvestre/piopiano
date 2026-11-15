/** The ways of hearing the whole passage that the analysis page offers, and which hypotheses the chosen one takes in. */
import {
  type Analysis,
  type Layer,
  layers,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  heardUntil,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";
import {
  type Interpretation,
  interpretationsAt,
} from "#state/harmonicAnalysis/interpretation.ts";
import { measuresLabel } from "#state/harmonicAnalysis/position.ts";
import { keyIdsOf } from "#state/page/harmonicAnalysisLanePlacement.ts";

/**
 * What the timeline brings out: every hypothesis considered, only the most likely interpretation,
 * or the interpretation that takes up a given hypothesis which the most likely one leaves out.
 */
export type HeardAs =
  | { kind: "Everything" }
  | { kind: "MostLikely" }
  | { kind: "Alternative"; rootId: string };

export type Choice = Readonly<{
  heardAs: HeardAs;
  isChosen: boolean;
  /** The hypothesis that sets an alternative interpretation apart, and the measures it lies in. */
  root: Belief | undefined;
  place: string | undefined;
}>;

/** The choices at the given event: everything, the most likely interpretation, and each alternative to it. */
export function choices(
  analysis: Analysis,
  eventIndex: number,
  heardAs: HeardAs,
): readonly Choice[] {
  const until = heardUntil(analysis, eventIndex);
  const shown = effective(analysis, eventIndex, heardAs);
  const alternatives = interpretationsAt(analysis, eventIndex).flatMap(
    ({ root }) => (root === undefined ? [] : [root]),
  );
  return [
    plain({ kind: "Everything" }, shown),
    plain({ kind: "MostLikely" }, shown),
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

/** The hypotheses of the interpretation being shown, or nothing when everything is shown. */
export function membersHeard(
  analysis: Analysis,
  eventIndex: number,
  heardAs: HeardAs,
): ReadonlySet<string> | undefined {
  return interpretationHeard(analysis, eventIndex, heardAs)?.memberIds;
}

/**
 * The keys the Roman numerals are read in at the given event: those of the interpretation shown, or of the most likely one when everything is shown.
 * Nothing when the analysis offers no interpretation.
 */
export function keyIdsHeard(
  analysis: Analysis,
  eventIndex: number,
  heardAs: HeardAs,
): ReadonlySet<string> | undefined {
  const interpretation =
    interpretationHeard(analysis, eventIndex, heardAs) ??
    interpretationsAt(analysis, eventIndex)[0];
  return interpretation && keyIdsOf(analysis, interpretation);
}

/** What is shown at the given event: the choice made, or everything while the chosen alternative has not come up yet. */
function effective(
  analysis: Analysis,
  eventIndex: number,
  heardAs: HeardAs,
): HeardAs {
  const isAvailable =
    heardAs.kind !== "Alternative" ||
    interpretationHeard(analysis, eventIndex, heardAs) !== undefined;
  return isAvailable ? heardAs : { kind: "Everything" };
}

function interpretationHeard(
  analysis: Analysis,
  eventIndex: number,
  heardAs: HeardAs,
): Interpretation | undefined {
  if (heardAs.kind === "Everything") return undefined;
  const interpretations = interpretationsAt(analysis, eventIndex);
  return heardAs.kind === "MostLikely"
    ? interpretations[0]
    : interpretations.find(
        ({ root }) => root?.hypothesis.id === heardAs.rootId,
      );
}

function plain(heardAs: HeardAs, shown: HeardAs): Choice {
  return {
    heardAs,
    isChosen: heardAs.kind === shown.kind,
    root: undefined,
    place: undefined,
  };
}
