/** A hypothesis as a path through one layer can take it in, for the path tables of `pathShortfall.ts`. */

export type Stage = Readonly<{
  id: string;
  start: number;
  /** The event the next hypothesis begins at, or none while the hypothesis may still continue. */
  end: number | undefined;
  /** Whether a path may leave the hypothesis at any event, as for a bass heard on through a rest, rather than only where its span ends. */
  isLeftAnywhere: boolean;
  /** Where a path may leave a hypothesis that may be left anywhere, where only some events within its span can be places to leave it. None means every event. */
  isLeftWithinAt?: (event: number) => boolean;
  /** What the hypothesis costs the path at an event of its span. */
  costAt: (event: number) => number;
  /** What the hypothesis costs the path from where it begins up to the event before the given one, where it can say so without adding up each event's cost. */
  costBefore?: (event: number) => number;
  /** What a path pays to take the hypothesis up at its first event. */
  entryCost: number;
  /**
   * What a path pays on top of the entry cost to take the hypothesis up straight after the hypothesis with the given id.
   * It is less than nothing where the hypothesis meets what that one leads a listener to expect. None means nothing, after any hypothesis.
   */
  linkCostAfter?: (previousId: string) => number;
  /** Whether a path may take the hypothesis up only straight after another, never after no hypothesis or at the first event. */
  isTakenUpOnlyAfterAnother?: boolean;
  /** What a path pays to pass from the hypothesis to no hypothesis at all, rather than straight on to another. None means nothing. */
  gapCostAfter?: number;
  /** Whether a path may pass from the hypothesis to no hypothesis only where its span ends, though it may pass to another anywhere. */
  isGapReachedOnlyAtEnd?: boolean;
}>;

/** The stage at the index, which the caller knows to be among the stages. */
export function stageAt(stages: readonly Stage[], index: number): Stage {
  const stage = stages[index];
  if (stage === undefined) throw new Error(`No stage at ${index}.`);
  return stage;
}

/** What a path pays on top of the entry cost to take the stage up straight after the other one, or after none. */
export function linkCostOf(stage: Stage, previous: Stage | undefined): number {
  if (previous === undefined)
    return stage.isTakenUpOnlyAfterAnother === true
      ? Number.POSITIVE_INFINITY
      : 0;
  return stage.linkCostAfter === undefined
    ? 0
    : stage.linkCostAfter(previous.id);
}

/** What a path pays to pass from the stage to no hypothesis at all at the event. */
export function gapCostOf(stage: Stage, event: number): number {
  return stage.isGapReachedOnlyAtEnd === true && stage.end !== event
    ? Number.POSITIVE_INFINITY
    : (stage.gapCostAfter ?? 0);
}

export function isActive(stage: Stage, event: number): boolean {
  return stage.start <= event && (stage.end === undefined || event < stage.end);
}

/** Whether a path through the hypothesis at the event before may pass to another at this event. */
export function isLeftAt(stage: Stage, event: number): boolean {
  return (
    stage.end === event ||
    (stage.isLeftAnywhere &&
      isActive(stage, event - 1) &&
      stage.start < event &&
      (stage.isLeftWithinAt?.(event) ?? true))
  );
}
