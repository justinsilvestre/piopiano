/**
 * Whether the analysis screen shows a hypothesis at one event of its span, and how likely it reads there,
 * read through the module the engine and the screen share, so that "offered" in the benchmark is what the user sees.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  covers,
  type Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { likelihoodBehind } from "#state/harmonicAnalysis/engine/ranking/likelihood.ts";
import type { RankedKind } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";
import {
  isOutrankedAt,
  shortfallAt,
} from "#state/harmonicAnalysis/shortfallByPlace.ts";

type Reading = Pick<Snapshot, "rankings">;

/** Whether the hypothesis is live, covers the event, and is not beyond its layer's margin there. */
export function isShownAt(
  reading: Reading,
  hypothesis: Hypothesis,
  event: number,
): boolean {
  return (
    covers(hypothesis, event) && !isOutrankedThere(reading, hypothesis, event)
  );
}

/** Whether the hypothesis falls beyond its layer's margin at the event, whatever its status. */
export function isOutrankedThere(
  { rankings }: Reading,
  hypothesis: Hypothesis,
  event: number,
): boolean {
  const ranking = rankings[hypothesis.kind as RankedKind];
  return ranking !== undefined && isOutrankedAt(ranking, hypothesis.id, event);
}

/** The hypothesis's likelihood at the event: by its shortfall there where its layer is weighed by place, and otherwise its single likelihood. */
export function likelihoodAt(
  reading: Pick<Snapshot, "rankings" | "likelihoods">,
  hypothesis: Hypothesis,
  event: number,
): number {
  const kind = hypothesis.kind as RankedKind;
  const ranking = reading.rankings[kind];
  const shortfall = ranking?.shortfallsByPlace?.has(hypothesis.id)
    ? shortfallAt(ranking, hypothesis.id, event)
    : undefined;
  return shortfall === undefined
    ? (reading.likelihoods.get(hypothesis.id) ?? 0)
    : likelihoodBehind(shortfall, kind);
}
