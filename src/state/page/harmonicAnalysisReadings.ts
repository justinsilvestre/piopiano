/** The ways of hearing the whole of the music so far that the analysis page offers, and which hypotheses the chosen one takes in. */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { type Belief, spanUntil } from "#state/harmonicAnalysis/belief.ts";
import { measuresLabel } from "#state/harmonicAnalysis/position.ts";
import { membersOf, readingsAt } from "#state/harmonicAnalysis/reading.ts";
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
  const { measures } = analysis;
  const alternatives = readingsAt(analysis, eventIndex).alternatives.map(
    ({ root }) => root,
  );
  return [
    plain({ kind: "Everything" }, shown),
    plain({ kind: "BestSupported" }, shown),
    ...alternatives.map((root) => ({
      heardAs: { kind: "Alternative", rootId: root.hypothesis.id } as const,
      isChosen:
        shown.kind === "Alternative" && shown.rootId === root.hypothesis.id,
      root,
      place: measuresLabel(measures, spanUntil(root.span, until)),
    })),
  ];
}

/** The hypotheses of the reading being shown, or nothing when everything is shown or the chosen alternative has not come up yet. */
export function membersHeard(
  analysis: Analysis,
  eventIndex: number,
  heardAs: HeardAs,
): ReadonlySet<string> | undefined {
  if (heardAs.kind === "Everything") return undefined;
  return membersOf(
    readingsAt(analysis, eventIndex),
    heardAs.kind === "Alternative" ? heardAs.rootId : undefined,
  );
}

/** What is shown at the given event: the choice made, or everything while the chosen alternative has not come up yet. */
function effective(
  analysis: Analysis,
  eventIndex: number,
  heardAs: HeardAs,
): HeardAs {
  const isAvailable =
    heardAs.kind !== "Alternative" ||
    readingsAt(analysis, eventIndex).alternatives.some(
      ({ root }) => root.hypothesis.id === heardAs.rootId,
    );
  return isAvailable ? heardAs : { kind: "Everything" };
}

function plain(heardAs: HeardAs, shown: HeardAs): Choice {
  return {
    heardAs,
    isChosen: heardAs.kind === shown.kind,
    root: undefined,
    place: undefined,
  };
}
