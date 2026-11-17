/**
 * How far behind the best path of its layer a hypothesis falls at one place in its span, and whether it is outranked there,
 * read from the layer's ranking, so that the engine, the screen, and the benchmark share one definition.
 */
import type {
  Ranking,
  ShortfallRun,
} from "#state/harmonicAnalysis/analysis.ts";

/** A shortfall this little past the margin is at the margin, since sums of fractions may differ in their last digits. */
const TOLERANCE = 1e-9;

/**
 * How far the best path through the hypothesis at the event falls behind the best path of its layer: nothing where the best path takes it in,
 * and otherwise its shortfall there, or its single shortfall where the ranking keeps none by place.
 * It is undefined for a hypothesis the ranking does not hold.
 */
export function shortfallAt(
  ranking: Ranking,
  id: string,
  event: number,
): number | undefined {
  const taken = ranking.best.filter((each) => each.id === id);
  if (taken.some((each) => each.from <= event && event < each.to)) return 0;
  const runs = ranking.shortfallsByPlace?.get(id);
  if (runs !== undefined && runs.length > 0)
    return runAt(runs, event).shortfall;
  if (taken.length > 0) return 0;
  return ranking.alternatives.find((each) => each.id === id)?.shortfall;
}

/** A stretch of a hypothesis's span, from event `from` up to event `to`, over which it stands the same next to the best path of its layer. */
export type Place = Readonly<{
  from: number;
  to: number;
  shortfall: number;
  /** Whether the best path takes the hypothesis in here. */
  isTaken: boolean;
  isOutranked: boolean;
}>;

/**
 * The places of the hypothesis's span, divided where the best path takes it up or leaves it, where its shortfall changes, and where it is held offered,
 * where the ranking keeps its shortfall by place.
 */
export function placesOf(
  ranking: Ranking,
  id: string,
): readonly Place[] | undefined {
  const runs = ranking.shortfallsByPlace?.get(id);
  if (runs === undefined || runs.length === 0) return undefined;
  const taken = ranking.best.filter((each) => each.id === id);
  const held = ranking.heldByPlace?.get(id) ?? [];
  const bounds = [
    ...new Set(
      [...runs, ...taken, ...held].flatMap((each) => [each.from, each.to]),
    ),
  ].sort((a, b) => a - b);
  return bounds.slice(1).map((to, index) => {
    const from = bounds[index] as number;
    return {
      from,
      to,
      shortfall: shortfallAt(ranking, id, from) ?? 0,
      isTaken: taken.some((each) => each.from <= from && from < each.to),
      isOutranked: isOutrankedAt(ranking, id, from),
    };
  });
}

/**
 * Whether the hypothesis is set aside at the event: beyond its layer's margin there, and not held offered there.
 * A key is held offered over the stretches its ranking gives, while the music is away from it by a change of key no cadence has confirmed.
 */
export function isOutrankedAt(
  ranking: Ranking,
  id: string,
  event: number,
): boolean {
  const isHeld = (ranking.heldByPlace?.get(id) ?? []).some(
    (each) => each.from <= event && event < each.to,
  );
  return !isHeld && isBeyondMarginAt(ranking, id, event);
}

/**
 * Whether the hypothesis falls beyond its layer's margin at the event, whether or not it is held offered there.
 * A hypothesis the ranking keeps although it is beyond the margin over its whole span is held there by one of the engine's own rules,
 * such as the old key going on after a change of key until the change is confirmed, and is beyond the margin nowhere.
 */
export function isBeyondMarginAt(
  ranking: Ranking,
  id: string,
  event: number,
): boolean {
  const shortfall = shortfallAt(ranking, id, event);
  return (
    shortfall !== undefined &&
    isBeyond(shortfall, ranking.margin) &&
    !isHeldBeyondMargin(ranking, id)
  );
}

/** Whether the hypothesis is kept in the ranking although it is beyond the margin over its whole span. */
function isHeldBeyondMargin(ranking: Ranking, id: string): boolean {
  const single = ranking.alternatives.find((each) => each.id === id)?.shortfall;
  return single !== undefined && isBeyond(single, ranking.margin);
}

function isBeyond(shortfall: number, margin: number): boolean {
  return shortfall > margin + TOLERANCE;
}

/** The run that covers the event, or the nearest one where none does. */
function runAt(runs: readonly ShortfallRun[], event: number): ShortfallRun {
  const first = runs[0] as ShortfallRun;
  if (event < first.from) return first;
  return (
    runs.find((each) => each.from <= event && event < each.to) ??
    (runs.at(-1) as ShortfallRun)
  );
}
